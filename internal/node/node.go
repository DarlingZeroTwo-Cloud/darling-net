// Package node 整合信令、隧道、路由，提供节点的高层状态管理，供 CLI/桌面端调用。
package node

import (
	"fmt"
	"sync"
	"time"

	"darling-net/internal/config"
	"darling-net/internal/signal"
)

// State 节点运行状态。
type State int

const (
	StateDown State = iota
	StateConnecting
	StateUp
)

func (s State) String() string {
	switch s {
	case StateConnecting:
		return "连接中"
	case StateUp:
		return "已连接"
	default:
		return "未连接"
	}
}

// Node 一个组网节点（控制面）。数据面 TUN 在平台层(M3b/M4)接入。
type Node struct {
	cfg     config.Config
	sig     *signal.Client
	selfID  string
	state   State
	virtIP  string
	mu      sync.Mutex
	peers   []signal.PeerInfo
	stop    chan struct{}
}

// New 创建节点。
func New(cfg config.Config) *Node {
	return &Node{cfg: cfg, state: StateDown, stop: make(chan struct{})}
}

// Config 返回配置副本。
func (n *Node) Config() config.Config { return n.cfg }

// Up 连接信令并加入房间（控制面）。返回自身成员 ID。
// 数据面 TUN/路由在平台层接入（见 M3b/M4）。
func (n *Node) Up() (string, error) {
	n.mu.Lock()
	if n.state == StateUp || n.state == StateConnecting {
		n.mu.Unlock()
		return n.selfID, fmt.Errorf("节点已在上电状态")
	}
	n.state = StateConnecting
	n.mu.Unlock()

	cfg := n.cfg
	url := cfg.Hub
	if url == "" {
		return "", fmt.Errorf("配置缺少 hub")
	}
	sig := signal.NewClient(signal.ClientConfig{
		HubURL: url,
		Room:   cfg.Room,
		Token:  cfg.Token,
		Name:   cfg.Name,
	})
	sig.OnPeers(func(peers []signal.PeerInfo) {
		n.mu.Lock()
		n.peers = peers
		n.mu.Unlock()
	})
	sig.OnLeave(func(id string) {
		n.mu.Lock()
		kept := n.peers[:0]
		for _, p := range n.peers {
			if p.ID != id {
				kept = append(kept, p)
			}
		}
		n.peers = kept
		n.mu.Unlock()
	})

	id, err := sig.Connect(10 * time.Second)
	if err != nil {
		n.mu.Lock()
		n.state = StateDown
		n.mu.Unlock()
		return "", err
	}

	n.mu.Lock()
	n.sig = sig
	n.selfID = id
	n.state = StateUp
	n.mu.Unlock()
	return id, nil
}

// Down 断开并下电。
func (n *Node) Down() {
	n.mu.Lock()
	sig := n.sig
	n.sig = nil
	n.state = StateDown
	n.peers = nil
	n.mu.Unlock()
	if sig != nil {
		sig.Close()
	}
}

// Status 返回当前状态、自身 ID、成员列表。
func (n *Node) Status() (State, string, []signal.PeerInfo) {
	n.mu.Lock()
	defer n.mu.Unlock()
	peers := make([]signal.PeerInfo, len(n.peers))
	copy(peers, n.peers)
	return n.state, n.selfID, peers
}

// SendCandidates 向指定成员发送打洞候选（供数据面调用）。
func (n *Node) SendCandidates(toID string, cands []signal.Candidate) error {
	n.mu.Lock()
	sig := n.sig
	n.mu.Unlock()
	if sig == nil {
		return fmt.Errorf("节点未连接")
	}
	return sig.SendCandidates(toID, cands)
}
