# darling-net

免费虚拟组网。无界面守护进程，登录后自动连接，支持创建网络、邀请成员，全协议透明可用。

## 组成

```
┌──────────────────────┐       HTTPS/JSON        ┌────────────────────────┐
│  无界面守护进程       │ ─────────────────────▶ │  控制服务              │
│  (daemon/daemon.py)  │  login / join / heartbeat│  账号 / 网络 / 邀请 / 设备│
│  开机自启             │ ◀───────────────────── │                        │
│         │            │  网络凭据 + 虚拟 IP     └────────────────────────┘
│         ▼            │
│  虚拟网卡 (tun0)     │◀──── 自动中继 ────▶ 其他成员设备
└──────────────────────┘
```

- **控制服务**：`worker/` — 账号、网络、邀请码、设备与流量统计
- **数据通道**：`easytier-core` — 全协议虚拟网卡，自动经中继互联
- **守护进程**：`daemon/daemon.py` — 完全无 UI，登录后自动连接并保活，掉线自愈

## 部署控制服务

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create darling-net-db    # 将 database_id 填入 wrangler.toml
npx wrangler d1 execute darling-net-db --remote --file=schema.sql
npx wrangler secret put JWT_SECRET
npx wrangler deploy
```

`.github/workflows/deploy.yml` 已配置：在仓库 Settings → Secrets 添加部署凭据后，推送 main 即自动部署。

## 客户端

```bash
curl -fsSL https://net.darling02.de5.net/install.sh | bash
darling-net login
darling-net status
```

Windows（管理员 PowerShell）：
```powershell
irm https://net.darling02.de5.net/install.ps1 | iex
```

Android（Termux）：
```bash
curl -fsSL https://net.darling02.de5.net/install-android.sh | bash
```

## 命令

| 命令 | 说明 |
|---|---|
| `darling-net login` | 浏览器授权登录；已登录时提示当前账号 |
| `darling-net add` | 添加另一个账号 |
| `darling-net switch [名称/编号]` | 在已保存账号间切换 |
| `darling-net accounts` | 查看所有账号 |
| `darling-net logout` | 退出当前账号 |
| `darling-net status` | 连接状态、虚拟 IP、对端、流量 |
| `darling-net list` | 在线设备列表 |
| `darling-net ip` | 虚拟 IP |
| `darling-net up / down` | 启动 / 停止守护进程 |
| `darling-net admin` | 打开管理面板 |

## 邀请成员

1. 在管理面板「邀请」页选择网络，生成邀请链接
2. 对方打开链接，登录或注册后点「接受邀请」
3. 双方守护进程自动获取相同网络凭据并互联

## 权限

虚拟网卡需要 `CAP_NET_ADMIN`：
```bash
sudo setcap 'cap_net_admin,cap_net_raw+ep' ./easytier-core
```
