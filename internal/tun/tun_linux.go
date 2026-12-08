//go:build linux

package tun

import (
	"fmt"
	"os"
	"os/exec"
	"strings"
	"sync"
	"unsafe"

	"golang.org/x/sys/unix"
)

// LinuxTun 基于 /dev/net/tun 的三层虚拟网卡（TUN 模式，收发 IP 包）。
type LinuxTun struct {
	name string
	mtu  int
	file *os.File
	mu   sync.Mutex
}

// NewLinux 创建 Linux TUN 设备并配置 IP、启用转发。
// subnetCIDR 形如 "10.66.66.1/24"（网关在虚拟网内的地址）。
func NewLinux(cfg Config, subnetCIDR string) (*LinuxTun, error) {
	if cfg.MTU <= 0 {
		cfg.MTU = 1420
	}
	name := cfg.Name
	if name == "" {
		name = "darling0"
	}

	f, err := os.OpenFile("/dev/net/tun", os.O_RDWR, 0)
	if err != nil {
		return nil, fmt.Errorf("tun: 打开 /dev/net/tun: %w", err)
	}

	// TUNSETIFF: 创建/绑定 TUN 设备，IFF_TUN|IFF_NO_PI（无包信息头）
	req := ifReq{Flags: unix.IFF_TUN | unix.IFF_NO_PI}
	copy(req.Name[:], name)
	_, _, errno := unix.Syscall(unix.SYS_IOCTL, f.Fd(), unix.TUNSETIFF, uintptr(unsafe.Pointer(&req)))
	if errno != 0 {
		f.Close()
		return nil, fmt.Errorf("tun: TUNSETIFF: %s", errno.Error())
	}

	t := &LinuxTun{name: name, mtu: cfg.MTU, file: f}

	// 配置 IP 与 MTU，启用设备
	if err := t.setup(subnetCIDR); err != nil {
		f.Close()
		return nil, err
	}
	return t, nil
}

func (t *LinuxTun) setup(subnetCIDR string) error {
	if err := run("ip", "addr", "add", subnetCIDR, "dev", t.name); err != nil {
		return err
	}
	if err := run("ip", "link", "set", "dev", t.name, "mtu", fmt.Sprint(t.mtu)); err != nil {
		return err
	}
	return run("ip", "link", "set", "dev", t.name, "up")
}

func (t *LinuxTun) Name() string { return t.name }
func (t *LinuxTun) MTU() int     { return t.mtu }

// Read 读取一个 IP 包。
func (t *LinuxTun) Read(buf []byte) (int, error) {
	t.mu.Lock()
	f := t.file
	t.mu.Unlock()
	if f == nil {
		return 0, fmt.Errorf("tun: device closed")
	}
	n, err := f.Read(buf)
	return n, err
}

// Write 写出一个 IP 包。
func (t *LinuxTun) Write(buf []byte) (int, error) {
	t.mu.Lock()
	f := t.file
	t.mu.Unlock()
	if f == nil {
		return 0, fmt.Errorf("tun: device closed")
	}
	return f.Write(buf)
}

func (t *LinuxTun) Close() error {
	t.mu.Lock()
	f := t.file
	t.file = nil
	t.mu.Unlock()
	if f != nil {
		return f.Close()
	}
	return nil
}

// EnableForwarding 启用内核 IPv4 转发，并添加 NAT 伪装规则（出接口 autodetect）。
// 这一步让"未装客户端的家庭设备"经网关访问远程子网。
func EnableForwarding(wanIf string) error {
	if err := run("sysctl", "-w", "net.ipv4.ip_forward=1"); err != nil {
		return err
	}
	// NAT 伪装：从隧道出、走 wanIf 的流量做 MASQUERADE
	if err := run("iptables", "-t", "nat", "-C", "POSTROUTING", "-o", wanIf, "-j", "MASQUERADE"); err != nil {
		_ = run("iptables", "-t", "nat", "-A", "POSTROUTING", "-o", wanIf, "-j", "MASQUERADE")
	}
	return nil
}

// EnableProxyARP 在指定网卡上启用代理 ARP（同网段 L3↔L2 转换的关键）。
func EnableProxyARP(iface string) error {
	if err := run("sysctl", "-w", "net.ipv4.conf."+iface+".proxy_arp=1"); err != nil {
		return err
	}
	return run("sysctl", "-w", "net.ipv4.conf.all.proxy_arp=1")
}

// run 执行一条命令，失败返回包含 stderr 的错误。
func run(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%s %s: %w: %s", name, strings.Join(args, " "), err, strings.TrimSpace(string(out)))
	}
	return nil
}

// ifReq 用于 TUNSETIFF ioctl 的参数结构。
type ifReq struct {
	Name  [16]byte
	Flags uint16
	_     [22]byte
}
