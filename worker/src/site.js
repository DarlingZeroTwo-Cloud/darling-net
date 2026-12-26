import { icon, M3_CSS } from './theme.js';



const GH = 'https://gh.darling02.de5.net';
const REPO = 'DarlingZeroTwo-Cloud/darling-net';
const PORTAL = 'https://net.darling02.de5.net';

function shell(title, body, active = '') {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>${M3_CSS}</style></head><body>
<header class="m3-bar"><div class="wrap">
  <a class="m3-brand" href="/"><span class="mark">${icon('logo', 20)}</span>darling-net</a>
  <nav class="m3-nav">
    <a href="/" class="${active === 'home' ? 'active' : ''}">${icon('home', 18)}<span>首页</span></a>
    <a href="/downloads" class="${active === 'downloads' ? 'active' : ''}">${icon('download', 18)}<span>下载</span></a>
    <a href="/admin" class="${active === 'admin' ? 'active' : ''}">${icon('devices', 18)}<span>管理面板</span></a>
    <a href="${GH}/${REPO}" target="_blank">${icon('launch', 18)}<span>源码</span></a>
  </nav>
</div></header>
<main class="wrap">${body}</main>
<footer class="m3-footer">darling-net · 免费、自主可控的虚拟组网 · <a href="${GH}/${REPO}">源代码</a> · <a href="/admin">管理面板</a></footer>
</body></html>`;
}

export function homePage() {
  return shell('darling-net — 免费虚拟组网', `
  <div class="m3-hero">
    <span class="m3-chip">全协议 TCP / UDP / QUIC · 免费中转</span>
    <h1 class="m3-display">让所有设备<br><em>像在同一个局域网</em></h1>
    <p class="m3-body" style="max-width:660px;margin:0 auto">无界面守护进程，开机自启，浏览器一键授权。创建网络、邀请成员，实时查看在线设备、虚拟 IP 与流量走向。</p>
    <div class="m3-hero-actions" style="justify-content:center">
      <a class="m3-btn" href="/downloads">${icon('download', 18)}立即下载 / 安装</a>
      <a class="m3-btn outlined" href="/admin">${icon('devices', 18)}打开管理面板</a>
    </div>
  </div>
  <div class="m3-grid">
    <div class="m3-card"><h3><span class="lead">${icon('shield', 20)}</span>浏览器授权登录</h3>
      <p><code>darling-net login</code> 给出授权链接，浏览器点一下即完成；<code>add</code> 添加账号，<code>switch</code> 互相切换。</p></div>
    <div class="m3-card"><h3><span class="lead">${icon('speed', 20)}</span>无界面常驻</h3>
      <p>没有弹窗，没有多余界面。开机自启，登录后自动连接、掉线自愈，空闲时几乎不占资源。</p></div>
    <div class="m3-card"><h3><span class="lead">${icon('chart', 20)}</span>网页管理面板</h3>
      <p>在线机器数量、虚拟 IP、所属网络、收发流量、每个对端的延迟与协议走向，一目了然。</p></div>
    <div class="m3-card"><h3><span class="lead">${icon('network', 20)}</span>自动中继 · 国内直连</h3>
      <p>无需自己填写中转服务器，自动获取可用节点；发行版与安装脚本经加速分发。</p></div>
  </div>
  <section class="m3-section"><h2 class="m3-headline">三步开始</h2>
    <p class="m3-body" style="margin:0 0 20px">Linux 桌面 / 服务器，一条命令安装</p>
    <pre class="m3-code"><code>curl -fsSL ${PORTAL}/install.sh | bash
darling-net login        # 打开浏览器授权
darling-net status       # 查看虚拟 IP 与对端</code></pre>
    <p style="margin-top:18px"><a class="m3-btn tonal" href="/downloads">查看 Windows / Android / 源码</a></p>
  </section>
  <section class="m3-section"><h2 class="m3-headline">命令一览</h2>
    <div class="m3-card" style="overflow:auto"><table class="m3-table"><thead><tr><th>命令</th><th>说明</th></tr></thead><tbody>
    <tr><td class="mono">darling-net login</td><td>浏览器授权登录；已登录时不跳转</td></tr>
    <tr><td class="mono">darling-net add</td><td>添加另一个账号</td></tr>
    <tr><td class="mono">darling-net switch</td><td>在已保存账号间切换</td></tr>
    <tr><td class="mono">darling-net logout</td><td>退出当前账号</td></tr>
    <tr><td class="mono">darling-net status / list / ip</td><td>连接状态、设备列表、虚拟 IP</td></tr>
    <tr><td class="mono">darling-net up / down</td><td>启动 / 停止守护进程</td></tr>
    <tr><td class="mono">darling-net admin</td><td>打开管理面板</td></tr>
    </tbody></table></div>
  </section>
  `, 'home');
}

export function downloadsPage() {
  return shell('下载 / 安装 — darling-net', `
  <h1 class="m3-headline">下载与安装</h1>
  <p class="m3-body" style="margin:0 0 28px">所有安装包与脚本经加速分发，最新版本自动从仓库获取。</p>
  <div class="m3-grid">
    <div class="m3-card"><h3><span class="lead">${icon('linux', 20)}</span>Linux / 服务器</h3>
      <p>自动安装守护进程并配置开机自启。</p>
      <pre class="m3-code" style="margin-top:16px"><code>curl -fsSL ${PORTAL}/install.sh | bash</code></pre>
      <p style="margin-top:12px"><a href="/install.sh">查看脚本</a></p></div>
    <div class="m3-card"><h3><span class="lead">${icon('windows', 20)}</span>Windows</h3>
      <p>管理员 PowerShell 一条命令，自动安装并创建开机自启任务。</p>
      <pre class="m3-code" style="margin-top:16px"><code>irm ${PORTAL}/install.ps1 | iex</code></pre>
      <p style="margin-top:12px"><a href="/install.ps1">查看脚本</a></p></div>
    <div class="m3-card"><h3><span class="lead">${icon('android', 20)}</span>Android (Termux)</h3>
      <p>在 Termux 中运行，支持手机加入网络。</p>
      <pre class="m3-code" style="margin-top:16px"><code>curl -fsSL ${PORTAL}/install-android.sh | bash</code></pre>
      <p style="margin-top:12px"><a href="/install-android.sh">查看脚本</a> · <a href="/mobile.apk" download="darling-net-android-v1.0.0.apk">下载 APK</a></p></div>
    <div class="m3-card"><h3><span class="lead">${icon('terminal', 20)}</span>发行版与源码</h3>
      <p>获取最新发行包与完整源代码。</p>
      <div class="m3-row" style="margin-top:16px">
        <a class="m3-btn sm" href="${GH}/${REPO}/releases/latest" target="_blank">${icon('download', 16)}最新发行版</a>
        <a class="m3-btn outlined sm" href="${GH}/${REPO}" target="_blank">${icon('launch', 16)}源代码仓库</a>
      </div></div>
  </div>
  <section class="m3-section"><h2 class="m3-headline">安装后</h2>
    <pre class="m3-code"><code>darling-net login     # 浏览器授权
darling-net status    # 查看虚拟 IP 与对端
darling-net admin     # 打开管理面板</code></pre>
  </section>
  `, 'downloads');
}

