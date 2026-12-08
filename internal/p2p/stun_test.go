package p2p

import (
	"testing"
	"time"
)

// TestLocalUDP 验证 UDP socket 能创建并拿到本地端口。
func TestLocalUDP(t *testing.T) {
	conn, err := LocalUDP(0)
	if err != nil {
		t.Fatalf("LocalUDP: %v", err)
	}
	defer conn.Close()
	if conn.LocalAddr() == nil {
		t.Fatal("LocalAddr 为 nil")
	}
	t.Logf("本地端口: %s", conn.LocalAddr())
}

// TestDiscoverEndpoint 用公共 STUN 服务器探测公网端点。
// 网络不通（无 IPv6/VPN）时跳过，不算失败。
func TestDiscoverEndpoint(t *testing.T) {
	conn, err := LocalUDP(0)
	if err != nil {
		t.Fatalf("LocalUDP: %v", err)
	}
	defer conn.Close()

	servers := []string{
		"stun.l.google.com:19302",
		"stun1.l.google.com:19302",
		"stun.cloudflare.com:3478",
	}
	var lastErr error
	for _, srv := range servers {
		ep, err := DiscoverEndpoint(conn, srv, 4*time.Second)
		if err == nil {
			if ep.IP == "" || ep.Port == 0 {
				t.Fatalf("STUN 返回空端点: %+v", ep)
			}
			t.Logf("STUN(%s) 公网端点: %s", srv, ep.String())
			return // 成功即返回
		}
		lastErr = err
		t.Logf("STUN(%s) 失败: %v", srv, err)
	}
	t.Skipf("所有 STUN 服务器均不可达（网络限制），最后错误: %v", lastErr)
}
