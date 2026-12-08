// Package discover 自动识别本机信息：设备名、本地子网、网络接口。
// 避免硬编码：设备名取 hostname，子网从网卡枚举。
package discover

import (
	"net"
	"os"
	"sort"
)

// InterfaceInfo 一个网络接口的摘要。
type InterfaceInfo struct {
	Name    string
	IP      string
	Subnet  string // CIDR，如 192.168.1.0/24
	IsUp    bool
	IsLoop  bool
}

// Hostname 返回本机设备名（去尾部域名、去空白）。
func Hostname() string {
	h, err := os.Hostname()
	if err != nil || h == "" {
		return "unknown-device"
	}
	// 去掉域名部分，只留主机名
	for i := 0; i < len(h); i++ {
		if h[i] == '.' {
			h = h[:i]
			break
		}
	}
	return h
}

// LocalSubnets 枚举本机所有非回环的 IPv4 子网（CIDR）。
// 返回去重排序后的子网列表，供子网路由/NAT 使用。
func LocalSubnets() []string {
	return SubnetsOf(nil)
}

// SubnetsOf 枚举指定网卡的 IPv4 子网；ifaceNames 为 nil 时枚举全部非回环网卡。
func SubnetsOf(ifaceNames []string) []string {
	want := map[string]bool{}
	for _, n := range ifaceNames {
		want[n] = true
	}
	filterByName := len(want) > 0

	ifaces, err := net.Interfaces()
	if err != nil {
		return nil
	}
	seen := map[string]bool{}
	var out []string
	for _, ifc := range ifaces {
		if filterByName && !want[ifc.Name] {
			continue
		}
		if ifc.Flags&net.FlagUp == 0 || ifc.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, err := ifc.Addrs()
		if err != nil {
			continue
		}
		for _, a := range addrs {
			ipnet, ok := a.(*net.IPNet)
			if !ok {
				continue
			}
			// 只要 IPv4
			if ip4 := ipnet.IP.To4(); ip4 == nil {
				continue
			}
			cidr := ipnet.String()
			if !seen[cidr] {
				seen[cidr] = true
				out = append(out, cidr)
			}
		}
	}
	sort.Strings(out)
	return out
}

// Interfaces 返回本机所有非回环、已启用的网卡摘要。
func Interfaces() []InterfaceInfo {
	ifaces, err := net.Interfaces()
	if err != nil {
		return nil
	}
	var out []InterfaceInfo
	for _, ifc := range ifaces {
		if ifc.Flags&net.FlagUp == 0 || ifc.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := ifc.Addrs()
		for _, a := range addrs {
			ipnet, ok := a.(*net.IPNet)
			if !ok {
				continue
			}
			if ip4 := ipnet.IP.To4(); ip4 == nil {
				continue
			}
			out = append(out, InterfaceInfo{
				Name:   ifc.Name,
				IP:     ipnet.IP.String(),
				Subnet: ipnet.String(),
				IsUp:   ifc.Flags&net.FlagUp != 0,
				IsLoop: ifc.Flags&net.FlagLoopback != 0,
			})
			break // 每网卡取第一个 IPv4
		}
	}
	return out
}
