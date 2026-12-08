//go:build windows

package tun

import (
	"fmt"
	"os"

	"golang.zx2c4.com/wintun"
)

// WinTun 基于 wintun 的虚拟网卡（Windows）。
// 运行时依赖：可执行文件同目录或 PATH 下需有 wintun.dll（可从 https://www.wintun.net 获取）。
type WinTun struct {
	name    string
	mtu     int
	adapter *wintun.Adapter
	session wintun.Session
	started bool
}

// NewWindows 创建 wintun 虚拟网卡。需要管理员权限与 wintun.dll。
func NewWindows(cfg Config) (*WinTun, error) {
	if cfg.MTU <= 0 {
		cfg.MTU = 1420
	}
	name := cfg.Name
	if name == "" {
		name = "DarlingNet"
	}

	// 若 wintun.dll 不存在，提前给出清晰错误
	if _, err := os.Stat("wintun.dll"); err != nil {
		return nil, fmt.Errorf("tun: 未找到 wintun.dll（请从 https://www.wintun.net 下载并放到程序目录）: %w", err)
	}

	adapter, err := wintun.CreateAdapter(name, "DarlingNet", nil)
	if err != nil {
		adapter, err = wintun.OpenAdapter(name)
		if err != nil {
			return nil, fmt.Errorf("tun: 创建/打开适配器失败（需管理员权限）: %w", err)
		}
	}

	session, err := adapter.StartSession(uint32(cfg.MTU))
	if err != nil {
		adapter.Close()
		return nil, fmt.Errorf("tun: 启动会话: %w", err)
	}

	return &WinTun{name: name, mtu: cfg.MTU, adapter: adapter, session: session, started: true}, nil
}

func (d *WinTun) Name() string { return d.name }
func (d *WinTun) MTU() int     { return d.mtu }

// Read 读取一个 IP 包。
func (d *WinTun) Read(buf []byte) (int, error) {
	packet, err := d.session.ReceivePacket()
	if err != nil {
		return 0, err
	}
	n := copy(buf, packet)
	d.session.ReleaseReceivePacket(packet)
	return n, nil
}

// Write 写出一个 IP 包。
func (d *WinTun) Write(buf []byte) (int, error) {
	packet, err := d.session.AllocateSendPacket(len(buf))
	if err != nil {
		return 0, err
	}
	copy(packet, buf)
	d.session.SendPacket(packet)
	return len(buf), nil
}

func (d *WinTun) Close() error {
	if d.started {
		d.session.End()
		d.started = false
	}
	if d.adapter != nil {
		d.adapter.Close()
	}
	return nil
}
