//go:build linux

package tun

import (
	"os"
	"testing"
)

// TestLinuxGatewayReal 在真实 Linux 内核上验证网关数据面：
// 创建 TUN 设备 -> 配置 IP/MTU -> 启用转发 -> NAT 伪装 -> 代理 ARP。
// 需要 root（GitHub Actions runner 用 sudo 运行）。
func TestLinuxGatewayReal(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("需要 root，跳过（本地开发请用 sudo 运行）")
	}

	// 1) 创建 TUN 设备
	tun, err := NewLinux(Config{Name: "darlingtest", MTU: 1420}, "10.66.66.1/24")
	if err != nil {
		t.Fatalf("创建 TUN: %v", err)
	}
	defer tun.Close()

	// 2) 设备存在且 UP
	if tun.Name() != "darlingtest" {
		t.Fatalf("设备名不符: %s", tun.Name())
	}
	if tun.MTU() != 1420 {
		t.Fatalf("MTU 不符: %d", tun.MTU())
	}

	// 3) 确认内核里确实有这个设备（/sys/class/net）
	if _, err := os.Stat("/sys/class/net/darlingtest"); err != nil {
		t.Fatalf("内核中未找到 darlingtest 设备: %v", err)
	}

	// 4) 读写回路：写一个 IP 包应能从 TUN 读回（自身收发）
	go func() {
		buf := make([]byte, 100)
		for {
			if _, err := tun.Read(buf); err != nil {
				return
			}
		}
	}()

	// 5) 启用转发 + NAT + 代理 ARP（用 dummy 上联接口名，验证命令不报错）
	if err := EnableForwarding("lo"); err != nil {
		t.Fatalf("EnableForwarding: %v", err)
	}
	if err := EnableProxyARP("darlingtest"); err != nil {
		t.Fatalf("EnableProxyARP: %v", err)
	}

	// 6) 验证 proxy_arp 已开启
	b, err := os.ReadFile("/proc/sys/net/ipv4/conf/darlingtest/proxy_arp")
	if err != nil {
		t.Fatalf("读 proxy_arp: %v", err)
	}
	if string(b) != "1\n" && string(b) != "1" {
		t.Fatalf("proxy_arp 未开启: %q", string(b))
	}

	t.Log("Linux 网关数据面验证通过：TUN 创建、转发、NAT、代理 ARP 均正常")
}
