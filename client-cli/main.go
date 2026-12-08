package main

import (
	"flag"
	"fmt"
	"os"
	"time"

	"darling-net/internal/config"
	"darling-net/internal/discover"
	"darling-net/internal/node"
)

const defaultConfigPath = "darling.json"

func main() {
	if len(os.Args) < 2 {
		usage()
		os.Exit(1)
	}
	cmd := os.Args[1]
	args := os.Args[2:]

	var err error
	switch cmd {
	case "init":
		err = cmdInit(args)
	case "up":
		err = cmdUp(args)
	case "down":
		err = cmdDown(args)
	case "status":
		err = cmdStatus(args)
	case "peers":
		err = cmdPeers(args)
	case "p2ptest":
		err = cmdP2PTest(args)
	case "version":
		fmt.Println("darling-net client v0.0.1 (M5)")
	default:
		usage()
		os.Exit(1)
	}
	if err != nil {
		fmt.Fprintf(os.Stderr, "错误: %v\n", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Println(`DarlingNet 客户端
用法:
  darling-cli init   [-o 配置文件]        生成默认配置
  darling-cli up     [-c 配置文件]        连接组网
  darling-cli down   [-c 配置文件]        断开
  darling-cli status [-c 配置文件]        查看状态
  darling-cli peers  [-c 配置文件]        查看对端列表
  darling-cli p2ptest [-c 配置文件] [-timeout 30s]  跨网 P2P 实测
  darling-cli version                     版本`)
}

func configPath(args []string) string {
	fs := flag.NewFlagSet("cfg", flag.ContinueOnError)
	p := fs.String("c", defaultConfigPath, "配置文件路径")
	_ = fs.Parse(args)
	return *p
}

// cmdInit 生成默认配置文件（名称/子网自动探测）。
func cmdInit(args []string) error {
	fs := flag.NewFlagSet("init", flag.ContinueOnError)
	out := fs.String("o", defaultConfigPath, "输出配置文件路径")
	name := fs.String("name", discover.Hostname(), "本机名称（默认自动取 hostname）")
	hub := fs.String("hub", "ws://192.168.1.1:8080/signal", "信令地址")
	room := fs.String("room", "darling", "房间 ID")
	if err := fs.Parse(args); err != nil {
		return err
	}
	cfg := config.Default()
	cfg.Name = *name
	cfg.Hub = *hub
	cfg.Room = *room
	if cfg.Name == "" {
		cfg.Name = discover.Hostname()
	}
	if err := config.Save(*out, cfg); err != nil {
		return err
	}
	fmt.Printf("已生成配置: %s\n  name=%s hub=%s room=%s subnets=%d\n",
		*out, cfg.Name, cfg.Hub, cfg.Room, len(cfg.Subnets))
	return nil
}

// newNode 加载配置并创建节点。
func newNode(args []string) (*node.Node, config.Config, error) {
	path := configPath(args)
	cfg, err := config.Load(path)
	if err != nil {
		return nil, cfg, fmt.Errorf("加载配置失败（可先运行 init）: %w", err)
	}
	return node.New(cfg), cfg, nil
}

// cmdUp 连接组网（控制面：信令 + 发现）。
func cmdUp(args []string) error {
	n, cfg, err := newNode(args)
	if err != nil {
		return err
	}
	fmt.Printf("连接 %s (room=%s, name=%s) ...\n", cfg.Hub, cfg.Room, cfg.Name)
	id, err := n.Up()
	if err != nil {
		return err
	}
	_, _, peers := n.Status()
	fmt.Printf("已连接，本机 ID=%s，当前成员 %d 个\n", id, len(peers))
	for _, p := range peers {
		fmt.Printf("  - %s (%s)\n", p.Name, p.ID)
	}
	// 数据面 TUN/路由在平台层接入（M3b/M4）。
	fmt.Println("提示：数据面 TUN/路由将在平台层接入后生效。按 Ctrl+C 退出。")
	select {} // 保持运行
}

func cmdDown(args []string) error {
	n, _, err := newNode(args)
	if err != nil {
		return err
	}
	n.Down()
	fmt.Println("已断开")
	return nil
}

func cmdStatus(args []string) error {
	n, cfg, err := newNode(args)
	if err != nil {
		return err
	}
	// status 需先连接才能拿到实时状态；这里展示配置与连接尝试
	_ = n
	fmt.Printf("配置: name=%s hub=%s room=%s\n", cfg.Name, cfg.Hub, cfg.Room)
	id, err := n.Up()
	if err != nil {
		return err
	}
	state, selfID, peers := n.Status()
	_ = id
	fmt.Printf("状态: %s  本机 ID=%s  成员 %d 个\n", state, selfID, len(peers))
	for _, p := range peers {
		fmt.Printf("  - %s (%s)\n", p.Name, p.ID)
	}
	n.Down()
	return nil
}

func cmdPeers(args []string) error {
	n, _, err := newNode(args)
	if err != nil {
		return err
	}
	if _, err := n.Up(); err != nil {
		return err
	}
	_, _, peers := n.Status()
	if len(peers) == 0 {
		fmt.Println("当前无其他成员")
	}
	for _, p := range peers {
		fmt.Printf("  %s (%s)\n", p.Name, p.ID)
	}
	n.Down()
	return nil
}

// cmdP2PTest 跨网 P2P 实测：连 Hub、交换候选、UDP 打洞、建隧道、互发帧。
func cmdP2PTest(args []string) error {
	fs := flag.NewFlagSet("p2ptest", flag.ContinueOnError)
	cfgPath := fs.String("c", defaultConfigPath, "配置文件路径")
	timeout := fs.Duration("timeout", 30*time.Second, "各阶段超时")
	if err := fs.Parse(args); err != nil {
		return err
	}
	cfg, err := config.Load(*cfgPath)
	if err != nil {
		return fmt.Errorf("加载配置失败（可先运行 init）: %w", err)
	}
	fmt.Printf("跨网 P2P 实测  hub=%s room=%s name=%s\n", cfg.Hub, cfg.Room, cfg.Name)
	return runP2PTest(cfg, *timeout)
}
