package p2p

import (
	"testing"
	"time"
)

// makeEthFrame 构造一个以太网帧。
func makeEthFrame(dstMAC [6]byte, et uint16, payload []byte) []byte {
	frame := make([]byte, EthHeader+len(payload))
	copy(frame[0:6], dstMAC[:])
	copy(frame[6:12], []byte{0x00, 0x11, 0x22, 0x33, 0x44, 0x55})
	frame[12] = byte(et >> 8)
	frame[13] = byte(et)
	copy(frame[EthHeader:], payload)
	return frame
}

var (
	unicastMAC   = [6]byte{0x00, 0x11, 0x22, 0x33, 0x44, 0x55}
	broadcastMAC = [6]byte{0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF}
	multicastMAC = [6]byte{0x01, 0x00, 0x5E, 0x00, 0x00, 0x01}
)

// dhcpPayload 构造一个目的端口 67 的 UDP/IPv4 载荷（字段位置对齐 isDHCP 解析）。
func dhcpPayload() []byte {
	p := make([]byte, 28)
	p[0] = 0x45 // IPv4, IHL=5(20字节)
	p[9] = 17   // proto = UDP
	// UDP 头从 IP 头后(偏移20)开始，目的端口在 UDP 头第 2-3 字节 => p[22], p[23]
	p[22] = 0
	p[23] = 67
	return p
}

func TestFilterUnicast(t *testing.T) {
	frame := makeEthFrame(unicastMAC, etherTypeIPv4, []byte("data"))
	for _, pol := range []FilterPolicy{FilterAllowAll, FilterSmart, FilterUnicastOnly} {
		if !ShouldForward(pol, frame) {
			t.Fatalf("单播在策略 %v 下应转发", pol)
		}
	}
}

func TestFilterBroadcastARP(t *testing.T) {
	frame := makeEthFrame(broadcastMAC, etherTypeARP, []byte("arp"))
	if !ShouldForward(FilterAllowAll, frame) {
		t.Fatal("AllowAll 应转发 ARP 广播")
	}
	if !ShouldForward(FilterSmart, frame) {
		t.Fatal("Smart 应转发 ARP 广播（必要广播）")
	}
	if ShouldForward(FilterUnicastOnly, frame) {
		t.Fatal("UnicastOnly 不应转发 ARP 广播")
	}
}

func TestFilterBroadcastNoise(t *testing.T) {
	// 广播但非 ARP/DHCP（噪音，如 mDNS 用 0x0800 但我们这里用非 DHCP 端口）
	frame := makeEthFrame(broadcastMAC, etherTypeIPv4, []byte("mdns-noise"))
	if !ShouldForward(FilterAllowAll, frame) {
		t.Fatal("AllowAll 应转发")
	}
	if ShouldForward(FilterSmart, frame) {
		t.Fatal("Smart 应丢弃非 ARP/DHCP 广播噪音")
	}
}

func TestFilterDHCPPassed(t *testing.T) {
	frame := makeEthFrame(broadcastMAC, etherTypeIPv4, dhcpPayload())
	if !ShouldForward(FilterSmart, frame) {
		t.Fatal("Smart 应放行 DHCP 广播")
	}
}

func TestFilterMulticast(t *testing.T) {
	frame := makeEthFrame(multicastMAC, etherTypeIPv6, []byte("mcast"))
	if ShouldForward(FilterSmart, frame) {
		t.Fatal("Smart 应丢弃组播噪音")
	}
}

func TestMTU(t *testing.T) {
	eff := EffectiveMTU(1500)
	if eff <= 0 || eff >= 1500 {
		t.Fatalf("有效 MTU 应在 (0,1500)，实得 %d", eff)
	}
	t.Logf("物理 1500 -> 有效 %d (开销 %d)", eff, TunnelOverhead)
	// 反推
	if PhysicalMTU(eff) != 1500 {
		t.Fatalf("反推物理 MTU 不符: %d", PhysicalMTU(eff))
	}
	if EffectiveMTU(0) != 0 {
		t.Fatalf("物理 MTU 0 应得有效 0")
	}
}

func TestBackoff(t *testing.T) {
	b := NewBackoff(100*time.Millisecond, 2*time.Second)
	b.jitterFn = func() float64 { return 0.5 } // 关闭抖动，便于断言

	first := b.Next()
	if first != 100*time.Millisecond {
		t.Fatalf("首次应为 100ms，实得 %v", first)
	}
	prev := first
	for i := 0; i < 10; i++ {
		cur := b.Next()
		if cur < prev {
			t.Fatalf("退避应非递减: prev=%v cur=%v", prev, cur)
		}
		prev = cur
	}
	if prev > 2*time.Second {
		t.Fatalf("应封顶 2s，实得 %v", prev)
	}

	b.Reset()
	if b.Next() != 100*time.Millisecond {
		t.Fatalf("Reset 后应回到首次延迟")
	}
}
