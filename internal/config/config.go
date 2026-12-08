// Package config 提供 DarlingNet 节点的配置加载与保存。
package config

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"darling-net/internal/discover"
)

// Config 节点配置。
type Config struct {
	Hub       string `json:"hub"`              // 信令地址，如 ws://192.168.1.1:8080/signal
	Room      string `json:"room"`             // 房间/网络 ID
	Token     string `json:"token"`            // 房间令牌（同时用于派生隧道密钥）
	Name      string `json:"name"`             // 本机名称
	Port      int    `json:"port,omitempty"`   // 本地 UDP 端口（0=自动）
	PowerSave bool   `json:"power_save"`       // 省流模式
	VirtualIP string `json:"virtual_ip,omitempty"` // 期望的虚拟 IP（可选）
	Subnets   []string `json:"subnets,omitempty"`  // 本机身后宣告的子网（网关模式）
}

// Default 返回一份自动探测的默认配置：
// 名称取本机 hostname，子网自动枚举本机网卡，避免硬编码预设。
func Default() Config {
	return Config{
		Hub:      "ws://192.168.1.1:8080/signal",
		Room:     "darling",
		Name:     discover.Hostname(),      // 自动识别设备名
		Subnets:  discover.LocalSubnets(),  // 自动枚举本地子网
	}
}

// Load 从 JSON 文件加载配置。
func Load(path string) (Config, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return Config{}, fmt.Errorf("读取配置 %s: %w", path, err)
	}
	var c Config
	if err := json.Unmarshal(b, &c); err != nil {
		return Config{}, fmt.Errorf("解析配置 %s: %w", path, err)
	}
	if c.Hub == "" || c.Room == "" {
		return Config{}, fmt.Errorf("配置缺少 hub 或 room")
	}
	return c, nil
}

// Save 保存配置到 JSON 文件（原子写：先写同目录临时文件，再 rename，避免崩溃损坏）。
func Save(path string, c Config) error {
	b, err := json.MarshalIndent(c, "", "  ")
	if err != nil {
		return fmt.Errorf("序列化配置: %w", err)
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".darling-*.tmp")
	if err != nil {
		return fmt.Errorf("创建临时文件: %w", err)
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(b); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return fmt.Errorf("写入临时文件: %w", err)
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return fmt.Errorf("sync: %w", err)
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return err
	}
	if err := os.Rename(tmpName, path); err != nil {
		os.Remove(tmpName)
		return fmt.Errorf("替换配置 %s: %w", path, err)
	}
	return nil
}
