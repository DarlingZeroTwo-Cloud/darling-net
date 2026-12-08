package router

import (
	"net"
	"testing"
)

func mustCIDR(t *testing.T, s string) net.IPNet {
	t.Helper()
	n, err := ParseCIDR(s)
	if err != nil {
		t.Fatalf("ParseCIDR(%s): %v", s, err)
	}
	return n
}

func ip(t *testing.T, s string) net.IP {
	t.Helper()
	p := net.ParseIP(s)
	if p == nil {
		t.Fatalf("非法 IP: %s", s)
	}
	return p
}

// TestLocalDelivery 家庭网段目标应本地交付。
func TestLocalDelivery(t *testing.T) {
	lan := mustCIDR(t, "192.168.1.0/24")
	r := NewRouter(lan)

	d, peer, _ := r.Lookup(ip(t, "192.168.1.55"))
	if d != DeliverLocal {
		t.Fatalf("家庭网段应本地交付，实得 %v", d)
	}
	if peer != "" {
		t.Fatalf("本地交付不应有 peer，实得 %v", peer)
	}
}

// TestForwardToPeerSubnet 对端子网目标应转发给该对端。
func TestForwardToPeerSubnet(t *testing.T) {
	r := NewRouter(mustCIDR(t, "192.168.1.0/24"))
	err := r.AddPeer(Peer{
		ID:       "peerA",
		Name:     "玩家A",
		VirtualIP: ip(t, "192.168.1.50"),
		Subnets:  []net.IPNet{mustCIDR(t, "192.168.2.0/24")},
	})
	if err != nil {
		t.Fatalf("AddPeer: %v", err)
	}

	d, peer, sn := r.Lookup(ip(t, "192.168.2.7"))
	if d != ForwardPeer {
		t.Fatalf("对端子网应转发，实得 %v", d)
	}
	if peer != "peerA" {
		t.Fatalf("应转发给 peerA，实得 %v", peer)
	}
	if sn == nil || sn.String() != "192.168.2.0/24" {
		t.Fatalf("命中子网不符: %v", sn)
	}
}

// TestLongestPrefixMatch 最长前缀匹配优先。
func TestLongestPrefixMatch(t *testing.T) {
	r := NewRouter(mustCIDR(t, "10.0.0.0/8"))
	_ = r.AddPeer(Peer{ID: "peerWide", Name: "宽", Subnets: []net.IPNet{mustCIDR(t, "10.0.0.0/8")}})
	_ = r.AddPeer(Peer{ID: "peerNarrow", Name: "窄", Subnets: []net.IPNet{mustCIDR(t, "10.1.2.0/24")}})

	// 10.1.2.5 应命中更精确的 /24
	d, peer, _ := r.Lookup(ip(t, "10.1.2.5"))
	if d != ForwardPeer || peer != "peerNarrow" {
		t.Fatalf("最长前缀应命中 peerNarrow，实得 d=%v peer=%v", d, peer)
	}
	// 10.9.9.9 只匹配 /8
	_, peer2, _ := r.Lookup(ip(t, "10.9.9.9"))
	if peer2 != "peerWide" {
		t.Fatalf("应命中 peerWide，实得 %v", peer2)
	}
}

// TestRemovePeer 移除对端后其路由失效。
func TestRemovePeer(t *testing.T) {
	r := NewRouter(mustCIDR(t, "192.168.1.0/24"))
	_ = r.AddPeer(Peer{ID: "peerB", Name: "B", Subnets: []net.IPNet{mustCIDR(t, "192.168.3.0/24")}})

	if _, peer, _ := r.Lookup(ip(t, "192.168.3.9")); peer != "peerB" {
		t.Fatalf("移除前应命中 peerB")
	}
	r.RemovePeer("peerB")
	d, _, _ := r.Lookup(ip(t, "192.168.3.9"))
	if d != NoRoute {
		t.Fatalf("移除后应 NoRoute，实得 %v", d)
	}
}

// TestPeerByVirtualIP 按虚拟 IP 查找对端。
func TestPeerByVirtualIP(t *testing.T) {
	r := NewRouter(mustCIDR(t, "192.168.1.0/24"))
	_ = r.AddPeer(Peer{ID: "peerC", Name: "C", VirtualIP: ip(t, "192.168.1.60")})

	p, ok := r.PeerByVirtualIP(ip(t, "192.168.1.60"))
	if !ok || p.ID != "peerC" {
		t.Fatalf("按虚拟 IP 查找失败: ok=%v", ok)
	}
	if _, ok := r.PeerByVirtualIP(ip(t, "192.168.1.99")); ok {
		t.Fatal("不存在的虚拟 IP 不应命中")
	}
}

// TestLocalBeatsPeer 本地网段比对端宽路由更精确时本地优先。
func TestLocalBeatsPeer(t *testing.T) {
	// 家庭网 192.168.1.0/24；对端宣告 192.168.0.0/16（更宽）
	r := NewRouter(mustCIDR(t, "192.168.1.0/24"))
	_ = r.AddPeer(Peer{ID: "peerD", Name: "D", Subnets: []net.IPNet{mustCIDR(t, "192.168.0.0/16")}})

	// 192.168.1.9 落在两者，本地 /24 更精确 → 本地交付
	d, _, _ := r.Lookup(ip(t, "192.168.1.9"))
	if d != DeliverLocal {
		t.Fatalf("本地 /24 应优先，实得 %v", d)
	}
	// 192.168.2.9 只落在对端 /16 → 转发
	d2, peer2, _ := r.Lookup(ip(t, "192.168.2.9"))
	if d2 != ForwardPeer || peer2 != "peerD" {
		t.Fatalf("应转发 peerD，实得 d=%v peer=%v", d2, peer2)
	}
}
