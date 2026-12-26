// darling-net official website + download portal (Tailscale-style UX)
const GH = 'https://gh.darling02.de5.net';
const REPO = 'DarlingZeroTwo-Cloud/darling-net';

const CSS = `
:root{--bg:#0b1020;--card:#131b2e;--line:#24304a;--fg:#e6edf7;--muted:#94a3b8;--accent:#38bdf8;--accent2:#22d3ee;--ok:#34d399}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
header{border-bottom:1px solid var(--line);background:rgba(11,16,32,.9);position:sticky;top:0;z-index:10}
header .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.logo{font-weight:800;font-size:20px;letter-spacing:.5px;display:flex;align-items:center;gap:10px}
.logo span{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:inline-block}
nav{display:flex;gap:22px;font-size:14px}
.hero{padding:80px 0 56px;text-align:center}
.hero h1{font-size:46px;margin:0 0 16px;line-height:1.15}
.hero h1 em{font-style:normal;background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;color:transparent}
.hero p{color:var(--muted);font-size:17px;max-width:680px;margin:0 auto 28px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:12px 22px;border-radius:10px;background:var(--accent);color:#06121e;font-weight:700;border:0;cursor:pointer;font-size:15px}
.btn:hover{background:var(--accent2);text-decoration:none}
.btn.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
.btn.ghost:hover{border-color:var(--accent)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin:36px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px}
.card h3{margin:0 0 8px;font-size:17px}
.card p{margin:0;color:var(--muted);font-size:14px}
pre{background:#070c18;border:1px solid var(--line);border-radius:10px;padding:16px;overflow-x:auto;font-size:13px;color:#cbd5e1}
code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line)}
th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.5px}
.badge{display:inline-block;padding:2px 9px;border-radius:999px;background:rgba(52,211,153,.15);color:var(--ok);font-size:12px;font-weight:600}
section{padding:48px 0;border-top:1px solid var(--line)}
h2{font-size:28px;margin:0 0 8px}
.sub{color:var(--muted);margin:0 0 28px}
footer{border-top:1px solid var(--line);padding:32px 0;color:var(--muted);font-size:13px;text-align:center}
`;

function shell(title, body) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${CSS}</style></head><body>
<header><div class="wrap"><a class="logo" href="/"><span></span>darling-net</a><nav>
<a href="/">首页</a><a href="/downloads">下载 / 安装</a><a href="/admin">管理面板</a><a href="${GH}/${REPO}" target="_blank">GitHub</a></nav></div></header>
<main class="wrap">${body}</main>
<footer>darling-net · 免费、自主可控的虚拟组网 · 中继采用 HMCL 公益节点 · <a href="${GH}/${REPO}">源代码</a></footer></body></html>`;
}

export function homePage() {
  return shell('darling-net — 免费虚拟组网', `
  <div class="hero">
    <span class="badge">Tailscale 操作逻辑 · 全协议 TCP/UDP/WG/QUIC</span>
    <h1>让所有设备<br><em>像在同一个局域网</em></h1>
    <p>无界面守护进程，开机自启，浏览器一键登录。强大的网页管理面板，实时查看在线设备、虚拟 IP 与流量走向。中转复用 HMCL 公益节点，国内直连可用。</p>
    <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <a class="btn" href="/downloads">立即下载 / 安装 →</a>
      <a class="btn ghost" href="/admin">打开管理面板</a>
    </div>
  </div>
  <div class="grid">
    <div class="card"><h3>🔐 浏览器授权登录</h3><p>与 Tailscale 完全一致：<code>darling-net login</code> 给出链接，浏览器点一下即授权；<code>add</code> 添加账号，<code>switch</code> 互相切换。</p></div>
    <div class="card"><h3>🖥️ 无界面常驻</h3><p>没有 TUI，没有弹窗。systemd 开机自启，登录后自动连接、掉线自愈，空闲也不占多余资源。</p></div>
    <div class="card"><h3>📊 网页管理面板</h3><p>在线机器数量、虚拟 IP、所属网络、收发流量、每个对端/中继的延迟与协议走向，一目了然。</p></div>
    <div class="card"><h3>🌐 免费中继 · 国内加速</h3><p>自动复用 HMCL 官方节点，无需自己填中转服务器；GitHub 发行版与安装脚本走 CF 加速。</p></div>
  </div>
  <section><h2>三步开始</h2><p class="sub">Linux 桌面 / 服务器，一条命令安装</p>
  <pre><code>curl -fsSL https://net.darling02.de5.net/install.sh | bash
darling-net login        # 打开浏览器授权
darling-net status       # 查看虚拟 IP 与对端</code></pre>
  <p style="margin-top:16px"><a class="btn ghost" href="/downloads">查看 Windows / Android / 源码 →</a></p></section>
  <section><h2>命令一览（与 Tailscale 一致）</h2>
  <table><thead><tr><th>命令</th><th>说明</th></tr></thead><tbody>
  <tr><td><code>darling-net login</code></td><td>浏览器授权登录；已登录时不跳转，提示 add</td></tr>
  <tr><td><code>darling-net add</code></td><td>添加另一个账号</td></tr>
  <tr><td><code>darling-net switch</code></td><td>在已保存账号间切换</td></tr>
  <tr><td><code>darling-net logout</code></td><td>退出当前账号</td></tr>
  <tr><td><code>darling-net status</code></td><td>查看连接状态、虚拟 IP、对端、流量</td></tr>
  <tr><td><code>darling-net up / down</code></td><td>启动 / 停止无界面守护进程</td></tr>
  <tr><td><code>darling-net admin</code></td><td>输出网页管理面板地址</td></tr>
  </tbody></table></section>`);
}

export const INSTALL_SH = `#!/usr/bin/env bash
# darling-net 一键安装脚本（Linux x86_64）
set -euo pipefail
PORTAL="https://net.darling02.de5.net"
GH="https://gh.darling02.de5.net"
REPO="DarlingZeroTwo-Cloud/darling-net"
DIR="$HOME/opt/darling-net"
mkdir -p "$DIR" && cd "$DIR"
echo "==> 下载 darling-net 客户端与 EasyTier 核心（CF 加速）"
curl -fSL --retry 3 -o darling_net_ctl.py "$GH/raw/$REPO/main/darling_net_ctl.py"
curl -fSL --retry 3 -o darling-net "$GH/raw/$REPO/main/darling-net"
curl -fSL --retry 3 -o daemon.py "$GH/raw/$REPO/main/daemon/daemon.py"
curl -fSL --retry 3 -o darling-net.service "$GH/raw/$REPO/main/daemon/darling-net.service"
curl -fSL --retry 3 -o easytier.zip "https://github.com/EasyTier/EasyTier/releases/download/v2.7.2/easytier-linux-x86_64-v2.7.2.zip" || true
if [ -f easytier.zip ]; then unzip -oq easytier.zip; fi
chmod +x darling-net
if [ -f easytier-core ]; then sudo setcap 'cap_net_admin,cap_net_raw+ep' easytier-core || true; fi
mkdir -p ~/.config/systemd/user
cp darling-net.service ~/.config/systemd/user/
sed -i "s|/home/darling/opt/darling-net|$DIR|g" ~/.config/systemd/user/darling-net.service
systemctl --user daemon-reload
systemctl --user enable --now darling-net.service
sudo ln -sf "$DIR/darling-net" /usr/local/bin/darling-net
echo "==> 安装完成。运行: darling-net login"
`;

export const INSTALL_ANDROID_SH = `#!/usr/bin/env bash
# darling-net Android 安装脚本（通过 Termux，CF 加速）
set -euo pipefail
GH="https://gh.darling02.de5.net"
REPO="DarlingZeroTwo-Cloud/darling-net"
echo "==> 安装依赖"
pkg install -y curl unzip python3 2>/dev/null || true
mkdir -p "$HOME/opt/darling-net" && cd "$HOME/opt/darling-net"
echo "==> 下载 EasyTier Android (aarch64) 与客户端（CF 加速）"
curl -fSL --retry 3 -o easytier.zip "$GH/$REPO/releases/latest/download/easytier-android-aarch64.zip" || true
if [ -f easytier.zip ]; then unzip -oq easytier.zip; fi
curl -fSL --retry 3 -o darling_net_ctl.py "$GH/raw/$REPO/main/darling_net_ctl.py"
curl -fSL --retry 3 -o darling-net "$GH/raw/$REPO/main/darling-net"
chmod +x darling-net
echo "==> 运行: darling-net login   （需 root/TUN 权限以创建虚拟网卡）"
`;

export const INSTALL_PS1 = `# darling-net Windows 一键安装脚本 (PowerShell, 以管理员身份运行)
# 所有下载经 Cloudflare 加速
$ErrorActionPreference = 'Stop'
$GH = 'https://gh.darling02.de5.net'
$REPO = 'DarlingZeroTwo-Cloud/darling-net'
$DIR = "$env:USERPROFILE\\opt\\darling-net"
New-Item -ItemType Directory -Force -Path $DIR | Out-Null
Set-Location $DIR

Write-Host '==> 下载 darling-net 客户端与 EasyTier Windows 核心（CF 加速）'
$files = @{
  'darling_net_ctl.py' = "$GH/raw/$REPO/main/darling_net_ctl.py"
  'darling-net.bat'    = "$GH/raw/$REPO/main/windows/darling-net.bat"
  'easytier.zip'       = "$GH/$REPO/releases/latest/download/easytier-windows-x86_64-v2.7.2.zip"
}
foreach ($name in $files.Keys) {
  try {
    Invoke-WebRequest -Uri $files[$name] -OutFile $name -UseBasicParsing
    Write-Host "  OK  $name"
  } catch { Write-Host "  SKIP $name : $($_.Exception.Message)" }
}
if (Test-Path easytier.zip) { Expand-Archive -Path easytier.zip -DestinationPath . -Force }

# 加入 PATH
$bin = "$DIR\\bin"
New-Item -ItemType Directory -Force -Path $bin | Out-Null
foreach ($f in @('easytier-core.exe','easytier-cli.exe')) {
  if (Test-Path $f) { Copy-Item $f "$bin\\$f" -Force }
}
if (Test-Path 'darling-net.bat') { Copy-Item 'darling-net.bat' "$bin\\darling-net.bat" -Force }
$env:Path = "$bin;$env:Path"
[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ";$bin", 'User')

# 安装为开机自启计划任务（无需登录即可运行，SYSTEM 权限创建 TUN 网卡）
$task = 'darling-net'
$action = New-ScheduledTaskAction -Execute "$bin\\easytier-core.exe" -Argument '--network-name darling-net --network-secret darling-free-net --peers tcp://183.66.27.22:39409 --dhcp'
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName $task

Write-Host ''
Write-Host '==> 安装完成。运行 darling-net login 在浏览器授权。'
Write-Host '==> 管理面板: https://net.darling02.de5.net/admin'
`;

export function downloadsPage() {
  return shell('下载 / 安装 — darling-net', `
  <section style="border:0"><h2>下载与安装</h2><p class="sub">所有 GitHub 资源均经 Cloudflare 加速，国内直连下载。</p>
  <div class="grid">
    <div class="card"><h3>🐧 Linux 一键安装脚本</h3><p>自动下载 EasyTier 核心、授予 TUN 权限、安装无界面服务与命令。</p>
      <pre style="margin-top:12px"><code>curl -fsSL https://net.darling02.de5.net/install.sh | bash</code></pre>
      <p style="margin-top:10px"><a href="/install.sh">直接查看脚本</a></p></div>
    <div class="card"><h3>📦 GitHub 最新发行版</h3><p>实时读取仓库 releases，自动套用 CF 加速链接。</p>
      <p style="margin-top:12px"><a class="btn" href="${GH}/${REPO}/releases/latest" target="_blank">获取最新发行版 →</a></p></div>
    <div class="card"><h3>🤖 Android 客户端</h3><p>Android 安装脚本与 EasyTier Android 包同样经 CF 加速。</p>
      <pre style="margin-top:12px"><code>curl -fsSL https://net.darling02.de5.net/install-android.sh | bash</code></pre></div>
     <div class="card"><h3>🪟 Windows 一键安装</h3><p>管理员 PowerShell 一条命令，自动下载核心、安装开机自启计划任务（SYSTEM 权限建 TUN）。</p>
      <pre style="margin-top:12px"><code>irm https://net.darling02.de5.net/install.ps1 | iex</code></pre>
      <p style="margin-top:10px"><a href="/install.ps1">直接查看脚本</a></p></div>
  </div>
  <div class="card"><h3>⚡ Cloudflare GitHub 加速代理</h3><p>任何 <code>github.com/${REPO}/...</code> 路径把域名换成 <code>gh.darling02.de5.net</code> 即可加速：</p>
  <pre><code># 原始 GitHub 链接
https://github.com/${REPO}/releases/download/&lt;tag&gt;/&lt;file&gt;
# 加速后（CF 代理，含 release 资产重定向改写）
https://gh.darling02.de5.net/${REPO}/releases/download/&lt;tag&gt;/&lt;file&gt;

# API / raw 同样支持
https://gh.darling02.de5.net/api/repos/${REPO}/releases
https://gh.darling02.de5.net/raw/${REPO}/main/README.md</code></pre>
  <p style="margin-top:12px" id="rel">正在加载最新发行版…</p></div>
  <script>
  fetch('${GH}/api/repos/${REPO}/releases?per_page=5').then(r=>r.json()).then(d=>{
    const el=document.getElementById('rel');
    if(!Array.isArray(d)||!d.length){el.textContent='暂无发行版，源码可直接获取。';return}
    el.innerHTML='<b>最近发行版：</b><br>'+d.map(x=>'<div style="margin:6px 0">• <a href="'+x.html_url.replace('https://github.com','${GH}')+'" target="_blank">'+x.tag_name+'</a> — '+(x.name||'')+'</div>').join('');
  }).catch(()=>{document.getElementById('rel').textContent='发行版列表加载失败，请直接访问 GitHub 加速链接。'});
  </script></section>`);
}

