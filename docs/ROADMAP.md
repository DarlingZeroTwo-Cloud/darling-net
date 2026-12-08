# DarlingNet 路线图与参考

## 里程碑

| 阶段 | 目标 | 验收标准 |
|---|---|---|
| **M0 骨架** | 工程结构、Go 模块、配置/日志骨架 | `go build ./...` 通过 |
| **M1 信令 Hub** | WebSocket 信令：注册/发现/候选交换/心跳 + Web 面板骨架 | 两个节点能通过 Hub 互相发现 |
| **M2 P2P 打洞** | STUN 探测 + UDP 打洞 + 加密隧道 | 异网两节点 P2P 打通、互 ping |
| **M3 网关桥接/路由** | Linux 网关 TAP 桥接 + TUN 路由 + NAT + proxy-ARP | 远程玩家拿原生 192.168.x，家庭设备可访问 |
| **M4 Windows 客户端** | TAP-Windows6 / wintun，CLI 可用 | Windows 玩家入网 |
| **M5 CLI 完整** | 子命令：up/down/status/peers/route，配置文件 | 一条命令拉起隧道 |
| **M6 Web 管理面板** | hub 管理页：成员、流量、隧道状态 | 浏览器可视化管控 |
| **M7 省流/状态机** | 隧道 SLEEP/ACTIVE 三态 + EWMA 自适应 + 省流开关 | 空闲隧道 CPU 占用显著下降 |
| **M8 Flutter 桌面端** | 设置 / 流量 / 对端 IP / 状态查看 | EXE/DEB 可安装运行 |
| **M9 加固** | 广播过滤、MTU 自适应、断线重连、加密加固 | 稳定性 |

## 客户端 UI 功能清单（Flutter 桌面端）

- 连接状态（已连接/连接中/断开）+ 一键连接
- 本机虚拟 IP（192.168.x）显示
- **对端列表**：对端名称、虚拟 IP、在线状态、延迟
- **流量统计**：实时上行/下行、累计流量、按对端统计
- **省流模式**开关（省流 / 高速）
- 网络设置：房间号/Token、子网、MTU、加密开关
- 日志查看
- 托盘最小化、开机自启

## Web 管理面板功能（hub）

- 成员列表（在线/离线、IP、版本）
- 网络拓扑概览
- 实时流量图
- 隧道状态（P2P / 中继、SLEEP/ACTIVE）
- Token / 房间管理
- 基础配置

## 开源参考

| 项目 | 语言 | 参考点 |
|---|---|---|
| [vnt-dev/vnt](https://github.com/vnt-dev/vnt) | Rust | 异地组网/P2P/NAT 穿透整体设计，UI 简洁 |
| [tailscale/tailscale](https://github.com/tailscale/tailscale) | Go | subnet router、DERP 中继、MagicDNS、客户端体验 |
| [zerotier/ZeroTierOne](https://github.com/zerotier/ZeroTierOne) | C++ | L2 桥接、managed routes、中心控制 |
| [EasyTier/EasyTier](https://github.com/EasyTier/EasyTier) | Rust | 国产、P2P+中转+子网代理，中文文档 |
| [jtgrassie/n2n](https://github.com/jtgrassie/n2n) | C | 极简 L2 P2P + supernode 中继，适合读懂原理 |
| [SoftEtherVPN](https://github.com/SoftEtherVPN/SoftEtherVPN) | C | Local Bridge（VPN 桥接物理网卡）实现参考 |
| [pion/stun](https://github.com/pion/stun) | Go | STUN/打洞库 |
| [songgao/water](https://github.com/songgao/water) | Go | 跨平台 TUN/TAP |

## 技术选型（已定）

- 语言：**Go**（hub / client-cli / 内部库），客户端 UI：**Flutter**
- TAP/TUN：Linux `tun/tap`；Windows TAP-Windows6 / wintun
- 打洞：`pion/stun` + 自研 simultaneous-open
- 加密：ChaCha20-Poly1305（无 AES-NI）/ AES-GCM（有 AES-NI），运行时探测
- 信令：WebSocket (JSON)
- 管理面板：hub 内嵌 HTTP + 前端（Node 构建，产物 embed 进二进制）
