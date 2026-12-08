// Package tun 提供跨平台的虚拟网卡抽象。
// 平台实现：
//   - Windows: wintun (需 wintun.dll)
//   - Linux:   /dev/net/tun
// 数据面读写以 []byte（IP 包 / 以太网帧）为单位。
package tun

import "errors"

// Device 虚拟网卡接口。
type Device interface {
	// Name 返回设备名。
	Name() string
	// MTU 返回 MTU。
	MTU() int
	// Read 读取一个数据包（阻塞）。
	Read(buf []byte) (int, error)
	// Write 写出一个数据包。
	Write(buf []byte) (int, error)
	// Close 关闭设备。
	Close() error
}

// Config 创建虚拟网卡的参数。
type Config struct {
	Name string
	MTU  int
}

var (
	// ErrUnsupported 平台不支持。
	ErrUnsupported = errors.New("tun: platform unsupported")
	// ErrAdminRequired 需要管理员权限。
	ErrAdminRequired = errors.New("tun: administrator privileges required")
)
