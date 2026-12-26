# darling-net

Tailscale 风格的免费虚拟组网：**无 TUI 的无界面守护进程 + Cloudflare Workers/D1 控制平面 + EasyTier 数据平面**。

登录后自动连接，支持创建网络、邀请成员，全部 TCP/UDP/WireGuard/QUIC 协议透明可用。

## 架构

```
┌─────────────────────────┐       HTTPS/JSON        ┌──────────────────────────┐
│  headless daemon        │ ──────────────────────▶ │ Cloudflare Worker        │
│  (daemon/daemon.py)     │  login / join / heartbeat│ + D1 (users/networks/    │
│  无 UI，开机自启         │ ◀────────────────────── │   members/invites)       │
│         │               │  network secret + IP    └──────────────────────────┘
│         ▼               │
│  easytier-core (tun0)   │◀──── 官方免费中继 ────▶ 其他成员设备
└─────────────────────────┘
```

- **控制平面**：`worker/` — Cloudflare Workers + D1，账号、网络、邀请码、成员管理
- **数据平面**：`easytier-core` — 全协议虚拟网卡，自动经中继互联
- **守护进程**：`daemon/daemon.py` — 完全无 UI，登录后自动连接并保活，掉线自愈

## 部署（Cloudflare）

```bash
cd worker
npm install
npx wrangler login                       # 或设置 CLOUDFLARE_API_TOKEN
npx wrangler d1 create darling-net-db    # 把输出的 database_id 填入 wrangler.toml
npx wrangler d1 execute darling-net-db --remote --file=schema.sql
npx wrangler secret put JWT_SECRET       # 随机 32+ 字节密钥
npx wrangler deploy
```

GitHub Actions 已配置（`.github/workflows/deploy.yml`）：在仓库 Settings → Secrets 添加
`CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID` 后，推送 main 即自动部署。

## 客户端（无 UI 守护进程）

```bash
# 1. 安装 systemd 用户服务
mkdir -p ~/.config/systemd/user
cp daemon/darling-net.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now darling-net.service

# 2. 配置账号（写入 ~/.config/darling-net/state.json 或环境变量）
export DARLING_PORTAL="https://net.darling02.de5.net"
export DARLING_EMAIL="you@example.com"
export DARLING_PASSWORD="..."
systemctl --user restart darling-net.service
```

守护进程启动后会自动登录、拉取网络名/密钥/虚拟 IP、启动 EasyTier 并每 60 秒上报心跳；
EasyTier 意外退出会自动重启，控制平面配置变更会在 5 分钟内生效。

## 邀请别人加入

1. 管理员调用 `POST /api/invites` 生成邀请码
2. 对方注册登录后调用 `POST /api/invites/redeem` 填入邀请码
3. 双方守护进程自动从服务端获取相同网络凭据并互联

## 权限

`easytier-core` 需要 `CAP_NET_ADMIN` 创建 `tun0`：
```bash
sudo setcap 'cap_net_admin,cap_net_raw+ep' ./easytier-core
```
