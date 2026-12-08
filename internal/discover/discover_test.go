package discover

import (
	"strings"
	"testing"
)

func TestHostname(t *testing.T) {
	h := Hostname()
	if h == "" {
		t.Fatal("hostname 不应为空")
	}
	if strings.Contains(h, ".") {
		t.Fatalf("hostname 应去掉域名部分，实得 %q", h)
	}
	t.Logf("设备名: %s", h)
}

func TestLocalSubnets(t *testing.T) {
	subnets := LocalSubnets()
	t.Logf("发现 %d 个本地子网: %v", len(subnets), subnets)
	// 本机至少应发现一个子网（Windows 上有虚拟网卡也算）
	if len(subnets) == 0 {
		t.Fatal("至少应发现一个子网")
	}
	for _, s := range subnets {
		if !strings.Contains(s, "/") {
			t.Fatalf("子网应为 CIDR 格式: %q", s)
		}
	}
}

func TestInterfaces(t *testing.T) {
	ifaces := Interfaces()
	if len(ifaces) == 0 {
		t.Fatal("应发现至少一个网卡")
	}
	for _, ifc := range ifaces {
		if ifc.Name == "" || ifc.IP == "" || ifc.Subnet == "" {
			t.Fatalf("网卡信息不完整: %+v", ifc)
		}
		t.Logf("网卡 %s: %s (%s)", ifc.Name, ifc.IP, ifc.Subnet)
	}
}
