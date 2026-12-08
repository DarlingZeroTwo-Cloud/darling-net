package p2p

import (
	"crypto/rand"
	"crypto/sha256"
	"fmt"
	"net"
	"sync"
	"time"

	"darling-net/internal/crypto"
)

// 隧道包类型。
const (
	pktPunch    = 0x01 // 打洞探测
	pktPunchAck = 0x02 // 打洞确认
	pktData     = 0x03 // 加密数据帧
)

// punchTimeout 单次打洞探测间隔。
const punchInterval = 150 * time.Millisecond

// Tunnel 一条 P2P 加密 UDP 隧道。
// 生命周期：NewTunnel -> Handshake(打洞) -> Send/Recv(加密数据) -> Close。
type Tunnel struct {
	conn   *net.UDPConn
	remote *net.UDPAddr
	cipher *crypto.SessionCipher
	punch  [16]byte // 打洞认证 token = SHA256("darling-punch:"+token)[:16]

	established chan struct{}
	once        sync.Once
	recvCh      chan []byte

	mu      sync.Mutex
	closed  bool
	peerSee bool // 是否已收到对端探测包
}

// deriveKey 从共享 token 派生 32 字节会话密钥。
func deriveKey(token string) []byte {
	sum := sha256.Sum256([]byte("darling-net-key:" + token))
	return sum[:]
}

// derivePunchToken 派生打洞认证 token。
func derivePunchToken(token string) [16]byte {
	sum := sha256.Sum256([]byte("darling-punch:" + token))
	var out [16]byte
	copy(out[:], sum[:16])
	return out
}

// NewTunnel 基于已有 UDP socket 与对端地址创建隧道（未握手）。
func NewTunnel(conn *net.UDPConn, remote *net.UDPAddr, token string) (*Tunnel, error) {
	cipher, err := crypto.NewSessionCipher(deriveKey(token))
	if err != nil {
		return nil, err
	}
	t := &Tunnel{
		conn:        conn,
		remote:      remote,
		cipher:      cipher,
		punch:       derivePunchToken(token),
		established: make(chan struct{}),
		recvCh:      make(chan []byte, 128),
	}
	return t, nil
}

// Handshake 执行 UDP 打洞握手，直到隧道建立或超时。
func (t *Tunnel) Handshake(timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	go t.recvLoop() // 启动接收循环（处理 PUNCH/ACK/DATA）

	nonce := make([]byte, 8)
	if _, err := rand.Read(nonce); err != nil {
		return fmt.Errorf("rand nonce: %w", err)
	}
	pkt := append([]byte{pktPunch}, t.punch[:]...)
	pkt = append(pkt, nonce...)

	ticker := time.NewTicker(punchInterval)
	defer ticker.Stop()
	for {
		select {
		case <-t.established:
			return nil
		case <-time.After(timeout):
			return fmt.Errorf("handshake timeout")
		default:
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("handshake timeout")
		}
		// 向对端公网端点发送探测包（打洞核心动作）
		if _, err := t.conn.WriteToUDP(pkt, t.remote); err != nil {
			return fmt.Errorf("send punch: %w", err)
		}
		time.Sleep(punchInterval)
		_ = ticker
	}
}

// recvLoop 接收循环：解复用 PUNCH/ACK/DATA。
func (t *Tunnel) recvLoop() {
	buf := make([]byte, 65535)
	for {
		n, from, err := t.conn.ReadFromUDP(buf)
		if err != nil {
			return
		}
		if n < 1 {
			continue
		}
		pktType := buf[0]
		payload := buf[1:n]

		switch pktType {
		case pktPunch:
			// 验证打洞 token
			if len(payload) < 16 || !equalBytes(payload[:16], t.punch[:]) {
				continue
			}
			t.markPeerSeen(from)
			// 回 ACK（echo 对端 nonce）
			if len(payload) >= 24 {
				ack := append([]byte{pktPunchAck}, t.punch[:]...)
				ack = append(ack, payload[16:24]...)
				if t.remote != nil {
					_, _ = t.conn.WriteToUDP(ack, from)
				}
			}
		case pktPunchAck:
			if len(payload) < 16 || !equalBytes(payload[:16], t.punch[:]) {
				continue
			}
			t.markPeerSeen(from)
		case pktData:
			// 加密数据帧：解密后投入接收队列
			pt, err := t.cipher.Decrypt(payload)
			if err != nil {
				continue
			}
			select {
			case t.recvCh <- pt:
			default:
				// 接收队列满，丢弃（慢消费者保护）
			}
		}
	}
}

// markPeerSeen 标记已收到对端包。首次收到时锁定对端地址并判定建立；
// 建立后冻结 remote（不再随后续包的源地址变化，避免 WARP/NAT 内部地址干扰数据路由）。
func (t *Tunnel) markPeerSeen(from *net.UDPAddr) {
	t.mu.Lock()
	t.peerSee = true
	est := t.isEstablished()
	// 未建立时才用对端源地址更新 remote；建立后冻结，保证数据走打通的路径
	if !est && from != nil {
		t.remote = from
	}
	t.mu.Unlock()
	t.once.Do(func() { close(t.established) })
}

// isEstablished 非阻塞检查是否已建立（调用方需持有 t.mu）。
func (t *Tunnel) isEstablished() bool {
	select {
	case <-t.established:
		return true
	default:
		return false
	}
}

// Established 返回隧道是否已建立（非阻塞）。
func (t *Tunnel) Established() bool {
	select {
	case <-t.established:
		return true
	default:
		return false
	}
}

// WaitEstablished 阻塞等待隧道建立。
func (t *Tunnel) WaitEstablished() <-chan struct{} {
	return t.established
}

// Send 发送一帧数据（加密）。
func (t *Tunnel) Send(frame []byte) error {
	if !t.Established() {
		return fmt.Errorf("tunnel not established")
	}
	ct, err := t.cipher.Encrypt(frame)
	if err != nil {
		return err
	}
	pkt := append([]byte{pktData}, ct...)
	t.mu.Lock()
	remote := t.remote
	t.mu.Unlock()
	if remote == nil {
		return fmt.Errorf("no remote endpoint")
	}
	_, err = t.conn.WriteToUDP(pkt, remote)
	return err
}

// RecvChan 返回接收数据帧的 channel。
func (t *Tunnel) RecvChan() <-chan []byte { return t.recvCh }

// Close 关闭隧道。
func (t *Tunnel) Close() {
	t.mu.Lock()
	if t.closed {
		t.mu.Unlock()
		return
	}
	t.closed = true
	t.mu.Unlock()
	_ = t.conn.Close()
}

func equalBytes(a, b []byte) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}
