package p2p

// 以太网类型常量。
const (
	etherTypeIPv4 = 0x0800
	etherTypeARP  = 0x0806
	etherTypeIPv6 = 0x86DD
)

// EthHeader 以太网帧头长度。
const EthHeader = 14

// FilterPolicy 广播/组播过滤策略。
type FilterPolicy int

const (
	// FilterAllowAll 不过滤（转发所有帧）。
	FilterAllowAll FilterPolicy = iota
	// FilterSmart 智能过滤：放行单播 + 必要广播(ARP/DHCP)，丢弃其他广播/组播噪音。
	FilterSmart
	// FilterUnicastOnly 只放行单播（最省带宽，但 DHCP/ARP 可能受影响）。
	FilterUnicastOnly
)

// isBroadcast 判断目的 MAC 是否为广播地址 (ff:ff:ff:ff:ff:ff)。
func isBroadcast(dst []byte) bool {
	if len(dst) < 6 {
		return false
	}
	for i := 0; i < 6; i++ {
		if dst[i] != 0xFF {
			return false
		}
	}
	return true
}

// isMulticast 判断目的 MAC 是否为组播（首字节最低位为 1）。
func isMulticast(dst []byte) bool {
	if len(dst) < 6 {
		return false
	}
	return dst[0]&0x01 == 1
}

// etherType 从以太网帧头提取 EtherType。
func etherType(frame []byte) (uint16, bool) {
	if len(frame) < EthHeader {
		return 0, false
	}
	return uint16(frame[12])<<8 | uint16(frame[13]), true
}

// isDHCP 判断 IPv4 UDP 帧是否为 DHCP（目的端口 67/68）。
// frame 为完整以太网帧。简化判断：IPv4 + UDP + 端口 67/68。
func isDHCP(frame []byte) bool {
	et, ok := etherType(frame)
	if !ok || et != etherTypeIPv4 {
		return false
	}
	// IPv4 头: IHL 在首字节低 4 位
	if len(frame) < EthHeader+20+8 {
		return false
	}
	ipStart := EthHeader
	ihl := int(frame[ipStart]&0x0F) * 4
	if ihl < 20 {
		return false
	}
	proto := frame[ipStart+9] // 协议字段
	if proto != 17 {          // UDP
		return false
	}
	udpStart := ipStart + ihl
	if len(frame) < udpStart+4 {
		return false
	}
	dstPort := int(frame[udpStart+2])<<8 | int(frame[udpStart+3])
	return dstPort == 67 || dstPort == 68
}

// ShouldForward 判断一帧是否应跨隧道转发（按策略过滤广播噪音）。
// 返回 true 表示转发。
func ShouldForward(policy FilterPolicy, frame []byte) bool {
	if len(frame) < EthHeader {
		return false
	}
	dst := frame[:6]
	switch policy {
	case FilterAllowAll:
		return true
	case FilterUnicastOnly:
		return !isBroadcast(dst) && !isMulticast(dst)
	case FilterSmart:
		if !isBroadcast(dst) && !isMulticast(dst) {
			return true // 单播放行
		}
		et, _ := etherType(frame)
		// 放行必要广播：ARP、DHCP
		if isBroadcast(dst) && et == etherTypeARP {
			return true
		}
		if isDHCP(frame) {
			return true
		}
		return false // 丢弃其他广播/组播噪音
	}
	return true
}
