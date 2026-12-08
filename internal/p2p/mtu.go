package p2p

// 隧道封装开销（字节）。
const (
	overheadOuterIP  = 20 // 外层 IPv4 头
	overheadOuterUDP = 8  // 外层 UDP 头
	overheadPktType  = 1  // 包类型字节
	// 加密开销 nonce(12) + tag(16) = 28，由 crypto.Overhead 提供
)

// TunnelOverhead 单个数据包的隧道封装总开销。
var TunnelOverhead = overheadOuterIP + overheadOuterUDP + overheadPktType + 28

// EffectiveMTU 根据物理链路 MTU 计算隧道内可用的有效 MTU。
// effective = physical - TunnelOverhead。
func EffectiveMTU(physicalMTU int) int {
	if physicalMTU <= TunnelOverhead {
		return 0
	}
	return physicalMTU - TunnelOverhead
}

// PhysicalMTU 由期望的有效 MTU 反推所需的物理链路 MTU。
func PhysicalMTU(effectiveMTU int) int {
	return effectiveMTU + TunnelOverhead
}
