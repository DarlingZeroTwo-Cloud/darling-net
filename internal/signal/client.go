package signal

import (
	"fmt"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// Client 是节点侧的信令客户端，连接 Hub 并收发信令。
type Client struct {
	url    string // ws://host/signal
	conn   *websocket.Conn
	selfID string
	name   string
	room   string

	mu       sync.Mutex
	peers    map[string]PeerInfo // 当前已知成员
	onPeers  func(peers []PeerInfo)
	onCand   func(from string, cands []Candidate)
	onLeave  func(id string)
	candCh   chan CandMsg
	joinedCh chan string
	done     chan struct{}
}

// CandMsg 一条收到的候选地址消息。
type CandMsg struct {
	From       string
	Candidates []Candidate
}

// ClientConfig 客户端连接配置。
type ClientConfig struct {
	HubURL string // 如 ws://192.168.1.1:8080/signal
	Room   string
	Token  string
	Name   string
}

// NewClient 创建信令客户端。
func NewClient(cfg ClientConfig) *Client {
	return &Client{
		url:      cfg.HubURL,
		room:     cfg.Room,
		name:     cfg.Name,
		peers:    make(map[string]PeerInfo),
		candCh:   make(chan CandMsg, 32),
		joinedCh: make(chan string, 1),
		done:     make(chan struct{}),
	}
}

// OnPeers 设置成员变化回调。
func (c *Client) OnPeers(fn func(peers []PeerInfo)) { c.onPeers = fn }

// OnCandidates 设置候选地址回调。
func (c *Client) OnCandidates(fn func(from string, cands []Candidate)) { c.onCand = fn }

// OnLeave 设置成员离开回调。
func (c *Client) OnLeave(fn func(id string)) { c.onLeave = fn }

// Connect 连接 Hub 并加入房间；阻塞直到收到 joined（返回自身 ID）。
func (c *Client) Connect(timeout time.Duration) (string, error) {
	dialer := websocket.Dialer{HandshakeTimeout: timeout}
	conn, _, err := dialer.Dial(c.url, nil)
	if err != nil {
		return "", fmt.Errorf("连接 Hub %s: %w", c.url, err)
	}
	c.conn = conn

	// 发送 join
	if err := conn.WriteJSON(Message{Type: TypeJoin, Room: c.room, Token: c.room, Name: c.name}); err != nil {
		return "", fmt.Errorf("发送 join: %w", err)
	}

	// 启动读循环
	go c.readLoop()

	// 等待 joined
	select {
	case id := <-c.joinedCh:
		return id, nil
	case <-time.After(timeout):
		return "", fmt.Errorf("等待 joined 超时")
	case <-c.done:
		return "", fmt.Errorf("连接已关闭")
	}
}

// readLoop 读取并分发服务端消息。
func (c *Client) readLoop() {
	defer close(c.done)
	for {
		var msg Message
		if err := c.conn.ReadJSON(&msg); err != nil {
			return
		}
		switch msg.Type {
		case TypeJoined:
			c.selfID = msg.SelfID
			c.mu.Lock()
			c.peers = make(map[string]PeerInfo)
			for _, p := range msg.Peers {
				c.peers[p.ID] = p
			}
			peers := c.snapshotPeers()
			c.mu.Unlock()
			c.joinedCh <- c.selfID
			if c.onPeers != nil {
				c.onPeers(peers)
			}
		case TypePeerJoined:
			c.mu.Lock()
			if msg.Peer != nil {
				c.peers[msg.Peer.ID] = *msg.Peer
			}
			peers := c.snapshotPeers()
			c.mu.Unlock()
			if c.onPeers != nil {
				c.onPeers(peers)
			}
		case TypePeerLeft:
			c.mu.Lock()
			delete(c.peers, msg.Peer.ID)
			c.mu.Unlock()
			if c.onLeave != nil {
				c.onLeave(msg.Peer.ID)
			}
		case TypeCandidates:
			if c.onCand != nil {
				c.onCand(msg.From, msg.Candidates)
			}
			select {
			case c.candCh <- CandMsg{From: msg.From, Candidates: msg.Candidates}:
			default:
			}
		}
	}
}

// snapshotPeers 返回成员快照（调用方需持有 c.mu）。
func (c *Client) snapshotPeers() []PeerInfo {
	out := make([]PeerInfo, 0, len(c.peers))
	for _, p := range c.peers {
		out = append(out, p)
	}
	return out
}

// SendCandidates 向指定成员发送打洞候选地址。
func (c *Client) SendCandidates(toID string, cands []Candidate) error {
	c.mu.Lock()
	conn := c.conn
	c.mu.Unlock()
	if conn == nil {
		return fmt.Errorf("未连接")
	}
	return conn.WriteJSON(Message{Type: TypeCandidates, To: toID, Candidates: cands})
}

// SelfID 返回自身成员 ID。
func (c *Client) SelfID() string { return c.selfID }

// CandChan 返回收到对端候选地址的 channel。
func (c *Client) CandChan() <-chan CandMsg { return c.candCh }

// Peers 返回当前成员快照。
func (c *Client) Peers() []PeerInfo {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.snapshotPeers()
}

// Close 关闭信令连接。
func (c *Client) Close() {
	c.mu.Lock()
	conn := c.conn
	c.mu.Unlock()
	if conn != nil {
		_ = conn.Close()
	}
}
