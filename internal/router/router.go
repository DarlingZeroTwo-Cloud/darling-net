package router

import (
	"fmt"
	"net"
	"strings"
	"sync"
)

// PeerID 标识一个远程对端（客户端节点）。
type PeerID string

// Peer 描述一个远程对端及其宣告的子网。
type Peer struct {
	ID       PeerID
	Name     string
	VirtualIP net.IP // 该对端在家庭网段的虚拟 IP（L2 桥接获得）
	Subnets  []net.IPNet // 该对端身后宣告的子网（其局域网）
}

// routeEntry 一条路由：目标子网 -> 对端。
type routeEntry struct {
	subnet net.IPNet
	peer   PeerID
}

// Router 网关的路由决策核心（纯逻辑，平台无关、可单测）。
// 职责：
//   - 维护对端与其虚拟 IP / 宣告子网。
//   - 给定目标 IP，做最长前缀匹配，决定转发给哪个对端。
//   - 判定目标是否属于本地 LAN（交给 L2 桥接）还是远端（走隧道）。
type Router struct {
	mu       sync.RWMutex
	localLAN net.IPNet // 家庭局域网网段
	peers    map[PeerID]*Peer
	routes   []routeEntry
}

// NewRouter 创建路由器，localLAN 为家庭局域网网段（如 192.168.1.0/24）。
func NewRouter(localLAN net.IPNet) *Router {
	return &Router{
		localLAN: localLAN,
		peers:    make(map[PeerID]*Peer),
	}
}

// ParseCIDR 解析 "192.168.1.0/24" 为 net.IPNet。
func ParseCIDR(s string) (net.IPNet, error) {
	_, ipnet, err := net.ParseCIDR(strings.TrimSpace(s))
	if err != nil {
		return net.IPNet{}, fmt.Errorf("解析网段 %q: %w", s, err)
	}
	return *ipnet, nil
}

// LocalLAN 返回家庭局域网网段副本。
func (r *Router) LocalLAN() net.IPNet {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return r.localLAN
}

// AddPeer 注册/更新一个对端（含其虚拟 IP 与宣告子网），并为其子网建路由。
func (r *Router) AddPeer(p Peer) error {
	if p.ID == "" {
		return fmt.Errorf("peer id 为空")
	}
	r.mu.Lock()
	defer r.mu.Unlock()

	// 移除该对端旧路由，避免重复
	r.removeRoutesOf(p.ID)
	r.peers[p.ID] = &p
	for _, sn := range p.Subnets {
		r.routes = append(r.routes, routeEntry{subnet: sn, peer: p.ID})
	}
	return nil
}

// RemovePeer 移除对端及其所有路由。
func (r *Router) RemovePeer(id PeerID) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.peers, id)
	r.removeRoutesOf(id)
}

// removeRoutesOf 删除某对端的所有路由（调用方需持有写锁）。
func (r *Router) removeRoutesOf(id PeerID) {
	kept := r.routes[:0]
	for _, rt := range r.routes {
		if rt.peer != id {
			kept = append(kept, rt)
		}
	}
	r.routes = kept
}

// Decision 是一次转发决策的结果。
type Decision int

const (
	// DeliverLocal 目标在本地 LAN（交给 L2 桥接/本机）。
	DeliverLocal Decision = iota
	// ForwardPeer 目标在某个对端身后（走该对端隧道）。
	ForwardPeer
	// NoRoute 无匹配路由（丢弃或默认处理）。
	NoRoute
)

// Lookup 对目标 IP 做转发决策，返回决策类型、命中的对端、命中子网。
// 规则：最长前缀匹配优先；本地 LAN 作为兜底（前缀长度参与比较）。
func (r *Router) Lookup(dst net.IP) (Decision, PeerID, *net.IPNet) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var best *routeEntry
	bestLen := -1
	for i := range r.routes {
		rt := &r.routes[i]
		if rt.subnet.Contains(dst) {
			ones, _ := rt.subnet.Mask.Size()
			if ones > bestLen {
				bestLen = ones
				best = rt
			}
		}
	}

	// 本地 LAN 兜底：若本地网段前缀更长（更精确）则本地交付
	localOnes, _ := r.localLAN.Mask.Size()
	if dstIsLocal(r.localLAN, dst) && localOnes > bestLen {
		return DeliverLocal, "", nil
	}
	if best != nil {
		sn := best.subnet
		return ForwardPeer, best.peer, &sn
	}
	if dstIsLocal(r.localLAN, dst) {
		return DeliverLocal, "", nil
	}
	return NoRoute, "", nil
}

// PeerByVirtualIP 按虚拟 IP 查找对端（L2 桥接下，家庭设备访问远程玩家的原生 IP）。
func (r *Router) PeerByVirtualIP(ip net.IP) (*Peer, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	for _, p := range r.peers {
		if p.VirtualIP != nil && p.VirtualIP.Equal(ip) {
			return p, true
		}
	}
	return nil, false
}

// Peers 返回所有对端快照。
func (r *Router) Peers() []Peer {
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]Peer, 0, len(r.peers))
	for _, p := range r.peers {
		out = append(out, *p)
	}
	return out
}

func dstIsLocal(local net.IPNet, dst net.IP) bool {
	return local.Contains(dst)
}
