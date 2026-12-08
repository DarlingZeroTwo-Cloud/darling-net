# DarlingNet 架构设计

> 去中心化 L2+L3 双协议组网软件。Go 实现，信令-only 服务器，数据全 P2P。

## 1. 目标

- 远程玩家装客户端后，拿到家庭局域网**原生 192.168.x IP**，像本地设备一样。
- 家庭里**没装客户端的设备**（手机/iOS/NAS），只要同局域网内有一台网关开着，也能访问远程玩家。
- **UDP 和 TCP 都支持**（游戏联机、远程桌面）。
- 服务器**只做信令**，数据面**全部 P2P**，不经服务器中转业务流量。
- 新手也能一键用好；进阶用户可调省流/高速。

## 2. 双协议混合模型（核心）

| 节点类型 | 走的协议 | 拿到的 IP |
|---|---|---|
| 装了客户端的远程玩家 | **L2 桥接 (TAP)** | 家庭原生 `192.168.1.x` |
| 没装客户端的家庭设备 | **L3 路由 + NAT (TUN)** | 经网关 NAT 访问远程玩家 |

```
远程玩家A(客户端) ──TAP(L2)桥接──► 家庭LAN ──► 拿到原生192.168.1.50
家庭手机/NAS(无客户端) ──TUN(L3)+NAT经网关──► 访问远程玩家A
```

- **网关 = 唯一漏斗**：所有跨网流量在网关做 加解密 + L3↔L2 转换（超级转换）。
- 网关需处理 **proxy-ARP**：同网段时决定包走隧道还是交给本机。

## 3. 三大组件

| 组件 | 运行位置 | 职责 | 不做 |
|---|---|---|---|
| **Hub (服务端)** | 任意可联网机器/挂 CF Tunnel | 信令：注册、发现、交换打洞 candidate、心跳 | ❌ 不转发业务数据 |
| **Gateway (网关)** | 家里 NAS / OpenWrt / PC | TAP 桥接进 LAN + TUN 路由 + P2P 隧道 + 转发 | ❌ 不做信令 |
| **Peer (客户端)** | 远程玩家电脑 | TAP + P2P 隧道 + 转发 | — |

## 4. 信令协议（Hub 只处理这些）

WebSocket (JSON)：

| 类型 | 方向 | 内容 |
|---|---|---|
| `join` | 节点→Hub | `{room, token, nodeInfo}` → `{selfId, peers[]}` |
| `candidates` | 节点↔Hub 广播 | `{toId, candidates:[{ip,port,proto}]}` |
| `peer-join` / `peer-leave` | Hub→节点 | 成员变化通知 |
| `heartbeat` | 双向 | 保活、清理掉线 |

Hub 无状态（成员表放内存），可随时重启。

## 5. NAT 穿透 / 数据面

1. 各节点用 **STUN** 探测公网 `ip:port`。
2. 经 Hub 交换 candidate。
3. **UDP 打洞**（simultaneous open）建立 P2P 隧道。
4. **IPv6 直连**：网关有公网 IPv6，IPv6 客户端免打洞直连（兜底优势）。
5. 数据帧 **ChaCha20-Poly1305 / AES-GCM** 加密，隧道内传输。

## 6. 性能优化（CPU / 线程）

- **网关是唯一漏斗**，加解密全在网关 → CPU 压力集中在此（与信令服务无关）。
- 硬件：推荐 **x86 迷你机 / PC 棒（有 AES-NI）**；弱 OpenWrt 路由器可能撑不住。
- 加密：有 AES-NI 用 **AES-GCM**，否则 **ChaCha20-Poly1305**；运行时探测。
- 线程：每隧道独立 goroutine（收/发）、TAP 独立读、带缓冲 channel 流水线。
- 锁：转发表**分片锁**，避免大锁。
- 内存：`sync.Pool` 复用帧缓冲，热路径零分配（减少 GC）。
- 批量：攒批加解密 + 批量 syscall。

## 7. 隧道电源管理（省流模式）

三态状态机：

```
SLEEP ──有流量──► ACTIVE ──持续空闲──► SLEEP
```

- **SLEEP**：仅低频 keepalive（维持 NAT 映射），极省 CPU。
- **ACTIVE**：全速收发 + 全速解密。
- **省流模式**：客户端设置可开关；按 EWMA 速率自适应升降档。
- 调度器每秒扫描所有隧道，按速率切换 SLEEP/ACTIVE。

## 8. 目录结构

```
darling-net/
├── hub/            # 信令服务器 + Web 管理面板
├── client-cli/     # 客户端 CLI（命令行部署，headless）
├── internal/
│   ├── protocol/   # 帧封装 / 信令消息定义
│   ├── crypto/     # 加解密 / 密钥协商
│   ├── tun/        # TUN/TAP 跨平台
│   ├── p2p/        # UDP 打洞 / P2P 隧道
│   ├── signal/     # WebSocket 信令客户端
│   └── router/     # L3 路由 / NAT / L2 桥接
├── web/            # 管理面板前端(嵌入 hub)
├── dashboard/      # Flutter 桌面客户端 UI
├── docs/           # 文档
└── go.mod
```

## 9. 风险与权衡

- **Windows TAP**：需 TAP-Windows6 驱动，是最难的平台；网关首选 Linux/OpenWrt。
- **纯 P2P 打洞失败率**：双方都在 CGNAT 后可能失败；网关公网 IPv6 是兜底。
- **L2 广播噪音**：需广播过滤（只放行 ARP/DHCP）。
- **MTU/分片**：隧道封装吃头部，需自动探测与重组。
- **proxy-ARP**：同网段 L3↔L2 转换的核心难点。
