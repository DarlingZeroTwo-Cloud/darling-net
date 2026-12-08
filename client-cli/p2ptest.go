package main

import (
	"fmt"
	"net"
	"time"

	"darling-net/internal/config"
	"darling-net/internal/crypto"
	"darling-net/internal/discover"
	"darling-net/internal/p2p"
	"darling-net/internal/signal"
)

// runP2PTest 跨网 P2P 实测：两端各跑一次，经 Hub 交换候选，UDP 打洞，建加密隧道，互发帧。
// 流程：
//  1. 建 UDP socket + STUN 探测公网端点（candidate）
//  2. 连 Hub、入房间，把 candidate 发给对端
//  3. 收到对端 candidate 后，向其公网端点打洞
//  4. 隧道建立后互发测试帧，验证双向加密数据
func runP2PTest(cfg config.Config, timeout time.Duration) error {
	// 1) UDP socket + STUN 探测公网端点
	udp, err := p2p.LocalUDP(cfg.Port)
	if err != nil {
		return fmt.Errorf("创建 UDP socket: %w", err)
	}
	defer udp.Close()
	localAddr := udp.LocalAddr().String()

	var myEP p2p.Endpoint
	stunServers := []string{
		"stun.l.google.com:19302",
		"stun1.l.google.com:19302",
		"stun.cloudflare.com:3478",
	}
	for _, srv := range stunServers {
		ep, err := p2p.DiscoverEndpoint(udp, srv, 4*time.Second)
		if err == nil {
			myEP = ep
			break
		}
		fmt.Printf("  STUN(%s) 失败: %v\n", srv, err)
	}
	if myEP.IP == "" {
		return fmt.Errorf("STUN 探测失败（无可用公网端点）")
	}
	fmt.Printf("[候选] 本地=%s  公网=%s\n", localAddr, myEP.String())

	// 2) 连 Hub、入房间；把候选发给对端
	sig := signal.NewClient(signal.ClientConfig{
		HubURL: cfg.Hub, Room: cfg.Room, Token: cfg.Token, Name: cfg.Name,
	})

	peerCh := make(chan string, 4)
	sig.OnPeers(func(peers []signal.PeerInfo) {
		for _, p := range peers {
			select {
			case peerCh <- p.ID:
			default:
			}
		}
	})

	if _, err := sig.Connect(timeout); err != nil {
		return fmt.Errorf("连接 Hub: %w", err)
	}
	defer sig.Close()
	selfID := sig.SelfID()
	fmt.Printf("[信令] 已连接 Hub，本机 ID=%s\n", selfID)

	// 等待对端出现
	fmt.Println("[等待] 等待对端加入同一房间 ...")
	remoteID := waitForPeer(sig, peerCh, timeout)
	if remoteID == "" {
		return fmt.Errorf("等待对端超时")
	}
	fmt.Printf("[对端] 发现对端 ID=%s\n", remoteID)

	// 3) 交换候选：发我的，收对端的
	cands := []signal.Candidate{{IP: myEP.IP, Port: myEP.Port, Proto: "udp"}}
	if err := sig.SendCandidates(remoteID, cands); err != nil {
		return fmt.Errorf("发送候选: %w", err)
	}
	fmt.Printf("[候选] 已发送我的公网端点 %s 给对端\n", myEP.String())

	var remoteCand signal.Candidate
	select {
	case cm := <-sig.CandChan():
		if len(cm.Candidates) == 0 {
			return fmt.Errorf("对端候选为空")
		}
		remoteCand = signal.Candidate{
			IP:    cm.Candidates[0].IP,
			Port:  cm.Candidates[0].Port,
			Proto: "udp",
		}
		fmt.Printf("[候选] 收到对端公网端点 %s\n", remoteCand.String())
	case <-time.After(timeout):
		return fmt.Errorf("等待对端候选超时")
	}

	// 4) 向对端公网端点打洞，建立加密隧道
	remoteUDP, err := net.ResolveUDPAddr("udp", fmt.Sprintf("%s:%d", remoteCand.IP, remoteCand.Port))
	if err != nil {
		return fmt.Errorf("解析对端地址: %w", err)
	}
	tun, err := p2p.NewTunnel(udp, remoteUDP, cfg.Token)
	if err != nil {
		return fmt.Errorf("创建隧道: %w", err)
	}
	defer tun.Close()

	fmt.Println("[打洞] 向对端公网端点发送探测包 ...")
	if err := tun.Handshake(timeout); err != nil {
		return fmt.Errorf("打洞失败: %w", err)
	}
	fmt.Println("[打洞] ✅ P2P 隧道已建立（跨网 UDP 打洞成功）")

	// 5) 互发测试帧
	frame := []byte(fmt.Sprintf("hello-from-%s-%d", discover.Hostname(), time.Now().UnixNano()))
	if err := tun.Send(frame); err != nil {
		return fmt.Errorf("发送测试帧: %w", err)
	}
	fmt.Printf("[数据] 已发送测试帧 (%d 字节)\n", len(frame))

	select {
	case got := <-tun.RecvChan():
		fmt.Printf("[数据] ✅ 收到对端帧 (%d 字节): %q\n", len(got), string(got))
	case <-time.After(timeout):
		return fmt.Errorf("等待对端帧超时")
	}

	fmt.Println("\n✅ 跨网 P2P 实测成功：UDP 打洞 + 加密隧道 + 双向数据")
	return nil
}

// waitForPeer 等待对端加入房间（返回对端 ID）。
func waitForPeer(sig *signal.Client, peerCh chan string, timeout time.Duration) string {
	// 先看是否已有对端
	if ps := sig.Peers(); len(ps) > 0 {
		return ps[0].ID
	}
	select {
	case id := <-peerCh:
		return id
	case <-time.After(timeout):
		return ""
	}
}

// 确保 crypto 被引用（隧道内部使用）。
var _ = crypto.KeySize
