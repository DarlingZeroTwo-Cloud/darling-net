// WebCrypto helpers: PBKDF2 password hashing + HMAC-SHA256 session tokens.

const enc = new TextEncoder();
const dec = new TextDecoder();

function toHex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function b64url(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hashPassword(password, saltHex = null) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256
  );
  return `${toHex(salt)}:${toHex(bits)}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || '').split(':');
  if (!saltHex || !hashHex) return false;
  const calc = (await hashPassword(password, saltHex)).split(':')[1];
  return calc === hashHex;
}

async function hmacKey(secret) {
  const s = String(secret || 'darling-net-dev-only-change-me');
  return crypto.subtle.importKey('raw', enc.encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signToken(payload, secret, ttlSec = 60 * 60 * 24 * 90) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const data = b64url(enc.encode(JSON.stringify(body)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(data));
  return `${data}.${b64url(sig)}`;
}

async function verifyToken(token, secret) {
  try {
    const [data, sig] = String(token || '').split('.');
    if (!data || !sig) return null;
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(data));
    if (!ok) return null;
    const body = JSON.parse(dec.decode(fromB64url(data)));
    if (body.exp && body.exp < Date.now() / 1000) return null;
    return body;
  } catch {
    return null;
  }
}

function randomId(n = 12) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return toHex(bytes);
}

// Tailscale-style admin console
function adminPage() {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>darling-net 管理面板</title>
<style>
:root{--bg:#0b1020;--card:#131b2e;--card2:#182238;--line:#24304a;--fg:#e6edf7;--muted:#94a3b8;--accent:#38bdf8;--accent2:#22d3ee;--ok:#34d399;--warn:#fbbf24;--err:#f87171}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#152544 0%,var(--bg) 55%);color:var(--fg);font:14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;min-height:100vh}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
header{border-bottom:1px solid var(--line);background:rgba(11,16,32,.85);position:sticky;top:0;z-index:10;backdrop-filter:blur(10px)}
header .wrap{max-width:1200px;margin:0 auto;padding:0 24px;height:60px;display:flex;align-items:center;justify-content:space-between}
.logo{font-weight:800;font-size:18px;display:flex;align-items:center;gap:10px}
.logo span{width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));display:inline-block}
nav{display:flex;gap:8px;align-items:center}
nav button,nav a{background:transparent;color:var(--muted);border:1px solid transparent;padding:7px 12px;border-radius:8px;cursor:pointer;font-size:13px}
nav button.active,nav button:hover,nav a:hover{color:var(--fg);background:var(--card2);border-color:var(--line)}
.wrap{max-width:1200px;margin:0 auto;padding:24px}
h1{font-size:24px;margin:0 0 4px}.sub{color:var(--muted);margin:0 0 24px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:24px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px}
.stat .k{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.6px}
.stat .v{font-size:28px;font-weight:750;margin-top:4px}
.stat .v small{font-size:13px;color:var(--muted);font-weight:400}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:18px}
.card h2{font-size:16px;margin:0 0 14px;display:flex;align-items:center;gap:8px}
.badge{display:inline-block;padding:2px 9px;border-radius:99px;background:rgba(56,189,248,.14);color:var(--accent);font-size:11px;font-weight:600;border:1px solid rgba(56,189,248,.25)}
.dot{width:8px;height:8px;border-radius:50%;display:inline-block;margin-right:6px}
.dot.on{background:var(--ok);box-shadow:0 0 8px var(--ok)}.dot.off{background:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;color:var(--muted);font-weight:600;padding:10px 12px;border-bottom:1px solid var(--line);font-size:12px}
td{padding:12px;border-bottom:1px solid rgba(36,48,74,.5);vertical-align:middle}
tr:last-child td{border-bottom:0}
tr:hover td{background:rgba(255,255,255,.02)}
.mono{font-family:ui-monospace,SFMono-Regular,monospace;font-size:12px}
.peers{margin-top:8px;background:#0b1224;border:1px solid var(--line);border-radius:8px;padding:8px 12px;font-size:12px;color:var(--muted)}
.peers b{color:var(--fg)}
.bar{height:6px;border-radius:99px;background:#0b1224;overflow:hidden;display:inline-block;width:70px;vertical-align:middle;margin-right:6px}
.bar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),var(--ok));border-radius:99px}
input,select{background:#0b1224;border:1px solid var(--line);color:var(--fg);border-radius:8px;padding:9px 12px;font-size:13px;outline:none}
input:focus,select:focus{border-color:var(--accent)}
.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:8px;background:var(--accent);color:#06121e;font-weight:700;border:0;cursor:pointer;font-size:13px}
.btn:hover{background:var(--accent2)}
.btn.ghost{background:transparent;color:var(--fg);border:1px solid var(--line)}
.btn.ghost:hover{border-color:var(--accent)}
.btn.sm{padding:5px 10px;font-size:12px}
.btn.danger{background:rgba(248,113,113,.14);color:var(--err);border:1px solid rgba(248,113,113,.3)}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.empty{text-align:center;color:var(--muted);padding:36px}
.tab{display:none}.tab.show{display:block}
.toast{position:fixed;bottom:24px;right:24px;background:var(--card2);border:1px solid var(--accent);color:var(--fg);padding:12px 18px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.4);display:none;z-index:99}
pre{background:#0b1224;border:1px solid var(--line);border-radius:8px;padding:12px;overflow:auto;font-size:12px}
code{font-family:ui-monospace,monospace;color:var(--accent2)}
</style></head><body>
<header><div class="wrap">
  <a class="logo" href="/"><span></span>darling-net</a>
  <nav>
    <button class="active" onclick="tab('devices',this)">设备</button>
    <button onclick="tab('networks',this)">网络</button>
    <button onclick="tab('invites',this)">邀请</button>
    <button onclick="tab('settings',this)">设置</button>
    <a href="/downloads">下载</a>
    <button onclick="logout()">退出</button>
  </nav>
</div></header>
<div class="wrap">
  <h1>管理面板 <span class="badge">Tailscale 风格</span></h1>
  <p class="sub">实时掌握在线设备、虚拟 IP、网络拓扑与流量走向 · 每 8 秒自动刷新</p>
  <div class="stats">
    <div class="stat"><div class="k">在线设备</div><div class="v" id="s-online">0 <small>/ 0 台</small></div></div>
    <div class="stat"><div class="k">我的网络</div><div class="v" id="s-nets">0 <small>个</small></div></div>
    <div class="stat"><div class="k">总接收 ↓</div><div class="v" id="s-rx">0 <small>B</small></div></div>
    <div class="stat"><div class="k">总发送 ↑</div><div class="v" id="s-tx">0 <small>B</small></div></div>
  </div>

  <div class="tab show" id="tab-devices">
    <div class="card"><h2>🖥️ 设备列表 <button class="btn ghost sm" style="margin-left:auto" onclick="load()">刷新</button></h2>
      <div style="overflow:auto"><table><thead><tr><th>机器名</th><th>虚拟 IP</th><th>状态</th><th>所属网络</th><th>接收 ↓</th><th>发送 ↑</th><th>最近在线</th><th>流量走向</th></tr></thead><tbody id="devices"></tbody></table></div>
    </div>
  </div>

  <div class="tab" id="tab-networks">
    <div class="card"><h2>🌐 创建网络</h2>
      <div class="row"><input id="netname" placeholder="网络名称，例如：我的家庭网" style="flex:1;min-width:220px">
      <button class="btn" onclick="createNet()">+ 创建网络</button></div>
      <p class="sub" style="margin:12px 0 0">创建后可生成邀请码，对方接受邀请即自动连入。</p>
    </div>
    <div class="card"><h2>已加入的网络</h2><div id="nets"></div></div>
  </div>

  <div class="tab" id="tab-invites">
    <div class="card"><h2>✉️ 生成邀请链接</h2>
      <div class="row"><select id="invnet" style="flex:1;min-width:220px"></select>
      <button class="btn" onclick="createInvite()">生成邀请链接</button></div>
      <p class="sub" style="margin:12px 0 0">把链接发给朋友，对方打开后登录/注册并点「接受邀请」，会自动加入并连接。</p>
    </div>
    <div class="card"><h2>邀请码记录</h2><div id="invites"></div></div>
  </div>

  <div class="tab" id="tab-settings">
    <div class="card"><h2>⚙️ 客户端命令速查（Tailscale 等价）</h2>
      <pre><code>darling-net login      # 浏览器授权登录（已登录不跳转）
darling-net add        # 添加另一个账号
darling-net switch     # 在多个账号间切换
darling-net accounts   # 查看所有账号
darling-net status     # 虚拟 IP、对端、流量
darling-net list       # 在线设备列表
darling-net ip         # 虚拟 IP
darling-net up / down  # 启动 / 停止守护进程
darling-net admin      # 打开本管理面板</code></pre>
    </div>
    <div class="card"><h2>🔗 安装与加速</h2>
      <div class="row"><a class="btn ghost" href="/downloads">下载 / 安装页</a><a class="btn ghost" href="https://gh.darling02.de5.net/DarlingZeroTwo-Cloud/darling-net" target="_blank">GitHub 加速</a></div>
    </div>
    <div class="card"><h2>🗑️ 移除设备</h2><p class="sub">在设备列表点「移除」可让该设备从列表下线；客户端断开后守护进程会自动重连。</p></div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
const TOKEN=localStorage.getItem('dn_token')||(document.cookie.match(/(?:^|;\\s*)dn_token=([^;]+)/)||[])[1];
if(!TOKEN) location.href='/login?key=web';
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',3000)}
function tab(name,btn){document.querySelectorAll('.tab').forEach(x=>x.classList.remove('show'));document.getElementById('tab-'+name).classList.add('show');document.querySelectorAll('nav button').forEach(x=>x.classList.remove('active'));if(btn)btn.classList.add('active')}
function logout(){localStorage.removeItem('dn_token');document.cookie='dn_token=;path=/;max-age=0';location.href='/login?key=web'}
async function api(path,method='GET',data){
  const r=await fetch(path,{method,headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOKEN},body:data?JSON.stringify(data):undefined});
  return r.json();
}
function fmt(n){n=Number(n)||0;if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';if(n<1073741824)return (n/1048576).toFixed(2)+' MB';return (n/1073741824).toFixed(2)+' GB'}
function ago(t){if(!t)return '-';const s=Math.floor((Date.now()-t)/1000);if(s<60)return '刚刚';if(s<3600)return s+' 分钟前';if(s<86400)return Math.floor(s/3600)+' 小时前';return Math.floor(s/86400)+' 天前'}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function load(){
  const d=await api('/api/admin/overview');
  if(!d.ok){if(d.error&&d.error.includes('登录'))logout();return}
  document.getElementById('s-online').innerHTML=d.online_count+' <small>/ '+(d.devices||[]).length+' 台</small>';
  document.getElementById('s-nets').innerHTML='- <small>个</small>';
  document.getElementById('s-rx').innerHTML=fmt(d.total_rx)+' <small>累计</small>';
  document.getElementById('s-tx').innerHTML=fmt(d.total_tx)+' <small>累计</small>';
  const tb=document.getElementById('devices');
  if(!(d.devices||[]).length){tb.innerHTML='<tr><td colspan="8" class="empty">暂无设备，运行 <code>darling-net login</code> 后会自动出现在这里</td></tr>'}
  else tb.innerHTML=d.devices.map(x=>{
    const peers=(x.peers||[]).map(p=>'<div>⇄ <b>'+esc(p.hostname)+'</b> ('+esc(p.ip||'relay')+') · ↓'+fmt(p.rx_bytes)+' ↑'+fmt(p.tx_bytes)+' · '+esc(p.lat_ms||'-')+'ms · '+esc(p.proto||'-')+'</div>').join('');
    return '<tr><td><span class="dot '+(x.online?'on':'off')+'"></span><b>'+esc(x.node_name)+'</b></td><td class="mono">'+(x.virtual_ip?'<span class="badge">'+esc(x.virtual_ip)+'</span>':'-')+'</td><td>'+(x.online?'<span style="color:var(--ok)">在线</span>':'离线')+'</td><td class="mono">'+esc((x.network_id||'').slice(0,14))+'</td><td class="mono">'+fmt(x.rx_bytes)+'</td><td class="mono">'+fmt(x.tx_bytes)+'</td><td>'+ago(x.last_seen)+'</td><td>'+(peers||'<span style="color:var(--muted)">暂无对端</span>')+'</td></tr>';
  }).join('');
  const ns=await api('/api/networks');
  if(ns.ok){
    document.getElementById('s-nets').innerHTML=ns.networks.length+' <small>个</small>';
    document.getElementById('nets').innerHTML=ns.networks.length?ns.networks.map(n=>'<div class="row" style="padding:12px 0;border-bottom:1px solid var(--line)"><div style="flex:1"><b>'+esc(n.name)+'</b> <span class="badge">'+esc(n.my_role)+'</span><div class="mono" style="color:var(--muted)">'+esc(n.id)+' · 密钥 '+esc(n.secret)+'</div></div><button class="btn ghost sm" onclick="copyInvite(\\''+n.id+'\\')">生成邀请</button></div>').join(''):'<div class="empty">还没有网络，先创建一个</div>';
    const sel=document.getElementById('invnet');const cur=sel.value;
    sel.innerHTML=ns.networks.map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');
    if(cur)sel.value=cur;
  }
  const iv=await api('/api/invites/list');
  if(iv.ok){
    document.getElementById('invites').innerHTML=(iv.invites||[]).length?iv.invites.map(i=>'<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="mono" style="flex:1">'+esc(i.code)+'</div><span class="badge">'+(i.used_at?'已使用':'有效')+'</span><button class="btn ghost sm" onclick="copyText(\\''+location.origin+'/invite/'+i.code+'\\')">复制链接</button></div>').join(''):'<div class="empty">暂无邀请码</div>';
  }
}
async function copyText(s){try{await navigator.clipboard.writeText(s);toast('已复制到剪贴板：'+s)}catch{toast(s)}}
async function createNet(){const name=document.getElementById('netname').value.trim();if(!name)return toast('请输入网络名称');const r=await api('/api/networks','POST',{name});toast(r.ok?'网络已创建':'创建失败：'+r.error);document.getElementById('netname').value='';load()}
async function createInvite(){const nid=document.getElementById('invnet').value;if(!nid)return toast('请先创建网络');const r=await api('/api/invites','POST',{network_id:nid});if(r.ok)copyText(r.invite_url);else toast('失败：'+r.error);load()}
async function copyInvite(nid){document.getElementById('invnet').value=nid;tab('invites',document.querySelectorAll('nav button')[2]);await createInvite()}
load();setInterval(load,8000);
</script></body></html>`;
}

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

function homePage() {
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

const INSTALL_SH = `#!/usr/bin/env bash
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

const INSTALL_ANDROID_SH = `#!/usr/bin/env bash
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

const INSTALL_PS1 = `# darling-net Windows 一键安装脚本 (PowerShell, 以管理员身份运行)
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

function downloadsPage() {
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


// Invite landing page: /invite/<code>
function invitePage(code) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>加入 darling-net 网络</title>
<style>
:root{--bg:#0b1020;--card:#131b2e;--line:#24304a;--fg:#e6edf7;--muted:#94a3b8;--accent:#38bdf8;--ok:#34d399}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
background:radial-gradient(ellipse at top,#152544 0%,var(--bg) 60%);color:var(--fg);font:15px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
.card{width:min(480px,92vw);background:var(--card);border:1px solid var(--line);border-radius:16px;padding:32px;box-shadow:0 24px 60px rgba(0,0,0,.35)}
.logo{font-weight:800;font-size:20px;display:flex;align-items:center;gap:10px;margin-bottom:22px}
.logo span{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--accent),#22d3ee);display:inline-block}
h1{margin:0 0 8px;font-size:24px}.sub{color:var(--muted);margin:0 0 22px}
.code{font-family:ui-monospace,monospace;background:#0b1224;border:1px solid var(--line);border-radius:10px;padding:12px 14px;letter-spacing:1px;color:var(--accent);margin-bottom:20px;word-break:break-all}
.btn{display:inline-flex;align-items:center;justify-content:center;width:100%;padding:12px;border-radius:10px;background:var(--accent);color:#06121e;font-weight:700;border:0;cursor:pointer;font-size:15px}
.btn:hover{background:#22d3ee}
.hint{color:var(--muted);font-size:13px;margin-top:16px}
a{color:var(--accent)}.err{color:#f87171}.ok{color:var(--ok)}
</style></head><body>
<div class="card">
  <div class="logo"><span></span>darling-net</div>
  <h1>你被邀请加入一个组网</h1>
  <p class="sub">接受邀请后，你的设备将自动连入对方的网络，无需填写中转服务器。</p>
  <div class="code" id="code">${String(code).replace(/[<>"]/g, '')}</div>
  <button class="btn" id="go">接受邀请并加入 →</button>
  <p class="hint" id="msg">需要先登录或注册 darling-net 账号；登录后将自动兑换此邀请码。</p>
</div>
<script>
const CODE=${JSON.stringify(code)};
const TOK=localStorage.getItem('dn_token')||(document.cookie.match(/(?:^|;\\s*)dn_token=([^;]+)/)||[])[1];
const msg=document.getElementById('msg'), go=document.getElementById('go');
async function redeem(){
  if(!TOK){ location.href='/login?key=web&redirect='+encodeURIComponent('/invite/'+CODE); return; }
  go.disabled=true; go.textContent='正在加入…';
  try{
    const r=await fetch('/api/invites/redeem',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOK},body:JSON.stringify({code:CODE})});
    const d=await r.json();
    if(!r.ok||!d.ok){ msg.className='hint err'; msg.textContent=d.error||'加入失败'; go.disabled=false; go.textContent='重试'; return; }
    msg.className='hint ok'; msg.textContent='✅ 已加入「'+(d.network_name||'网络')+'」，正在打开管理面板…';
    setTimeout(()=>location.href='/admin',1200);
  }catch(e){ msg.className='hint err'; msg.textContent='网络错误：'+e.message; go.disabled=false; go.textContent='重试'; }
}
go.onclick=redeem;
if(TOK) redeem();
</script></body></html>`;
}

// darling-net control plane — Cloudflare Workers + D1.
// Tailscale-style: browser device auth, multi-account profiles, networks,
// invitations, device registry, online IPs and traffic stats.






const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}
function html(text) {
  return new Response(text, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...CORS } });
}
function err(message, status = 400) { return json({ ok: false, error: message }, status); }
async function body(req) { try { return await req.json(); } catch { return {}; } }
async function auth(req, env) {
  const h = req.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const claims = token ? await verifyToken(token, env.JWT_SECRET) : null;
  if (!claims) return null;
  return await env.DB.prepare('SELECT id, email, display_name, created_at FROM users WHERE id=?').bind(claims.sub).first() || null;
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const worker = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (path.startsWith('/invite/') && method === 'GET') {
      return html(invitePage(path.slice(8)));
    }
    if (path === '/' && method === 'GET') {
      return html(homePage());
    }
    if (path === '/downloads' && method === 'GET') {
      return html(downloadsPage());
    }
    if (path === '/install.sh' && method === 'GET') {
      return new Response(INSTALL_SH, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    }
    if (path === '/install-android.sh' && method === 'GET') {
      return new Response(INSTALL_ANDROID_SH, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    }
    if (path === '/install.ps1' && method === 'GET') {
      return new Response(INSTALL_PS1, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
    }
    if (path.startsWith('/invite/') && method === 'GET') {
      return html(invitePage(path.slice(8)));
    }
    if (path.startsWith('/invite/') && method === 'GET') {
      return html(invitePage(path.slice(8)));
    }
    if (path === '/install.ps1' && method === 'GET') {
      return new Response(INSTALL_PS1, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (path === '/admin' && method === 'GET') {
      const hdr = req.headers.get('Authorization') || '';
      const cookieTok = (req.headers.get('Cookie') || '').match(/dn_token=([^;]+)/)?.[1] || '';
      const t = hdr.startsWith('Bearer ') ? hdr.slice(7) : cookieTok;
      const claims = t ? await verifyToken(t, env.JWT_SECRET) : null;
      if (!claims) return Response.redirect(new URL('/login?key=web', req.url).toString(), 302);
      return html(adminPage());
    }
    if (path === '/health') {
      return json({ ok: true, service: 'darling-net', version: '2.0.0', mode: 'control-plane' });
    }
    if (path === '/api/config') {
      return json({
        ok: true,
        relay_nodes: (env.RELAY_NODES || 'tcp://183.66.27.22:39409').split(',').map(s => s.trim()).filter(Boolean),
        node_list_url: env.NODE_LIST_URL || 'https://terracotta.glavo.site/nodes',
      });
    }

    // ===== Tailscale-style browser device login =====
    // CLI runs `darling-net login` -> prints login URL with key; user opens browser.
    if (path === '/login' && method === 'GET') {
      const key = url.searchParams.get('key') || '';
      const isWeb = key === 'web' || !key;
      const sess = (!isWeb && key) ? await env.DB.prepare('SELECT * FROM auth_sessions WHERE key=?').bind(key).first() : null;
      if (!isWeb && !sess) return html('<!doctype html><html lang="zh"><meta charset="utf-8"><body style="font-family:system-ui;background:#0f172a;color:#e2e8f0;padding:40px"><h2>链接已失效</h2><p>请重新运行 darling-net login</p><p><a style="color:#60a5fa" href="/admin">打开管理面板</a></p></body></html>');
      const deviceName = sess?.device_name || '';
      if (sess && sess.status === 'done') return html('<h2>✅ 已授权</h2><p>可以回到终端，设备会自动连接。</p>');
      return html(`<!doctype html><html lang="zh"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>登录 darling-net</title>
<style>body{font-family:system-ui;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
.box{background:#1e293b;padding:32px;border-radius:14px;width:min(400px,90vw);box-shadow:0 20px 60px #0006}
h1{margin:0 0 8px;font-size:22px}p{color:#94a3b8;font-size:14px}
input,button{width:100%;padding:11px;margin:8px 0;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:14px;box-sizing:border-box}
button{background:#2563eb;border:0;cursor:pointer;font-weight:600}button:hover{background:#1d4ed8}
a{color:#60a5fa}.err{color:#f87171;font-size:13px}</style>
<div class="box"><h1>🔐 登录 darling-net</h1>
<p>授权设备 <b>${esc(deviceName || '新设备')}</b> 加入你的组网</p>
<div id="form"><input id="email" placeholder="邮箱" type="email" autocomplete="username">
<input id="password" placeholder="密码" type="password" autocomplete="current-password">
<div class="err" id="err"></div>
<button onclick="submit()">登录并授权</button>
<p>还没有账号？<a href="javascript:showRegister()">注册</a></p></div>
<div id="reg" style="display:none"><input id="remail" placeholder="邮箱" type="email">
<input id="rname" placeholder="昵称（可选）">
<input id="rpass" placeholder="密码（至少6位）" type="password">
<div class="err" id="rerr"></div>
<button onclick="register()">注册并授权</button>
<p><a href="javascript:showLogin()">已有账号，返回登录</a></p></div></div>
<script>
const key=${JSON.stringify(key)};
async function call(p,b){const r=await fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});return r.json()}
async function finish(tok){localStorage.setItem('dn_token',tok);document.cookie='dn_token='+encodeURIComponent(tok)+';path=/;max-age=2592000;SameSite=Lax';const redir=new URLSearchParams(location.search).get('redirect');if(redir&&redir.startsWith('/')){location.href=redir;return}if(isWeb){location.href='/admin';return}const r=await call('/api/auth/device/approve',{key,token:tok});if(r.ok){document.getElementById('form').innerHTML='<h2>✅ 授权成功</h2><p>回到终端，设备会自动连接。</p><p><a href="/admin">打开管理面板 →</a></p>';document.getElementById('reg').style.display='none'}else alert(r.error)}
async function submit(){const r=await call('/api/auth/login',{email:document.getElementById('email').value,password:document.getElementById('password').value});if(r.ok)await finish(r.token);else document.getElementById('err').textContent=r.error}
async function register(){const r=await call('/api/auth/register',{email:document.getElementById('remail').value,display_name:document.getElementById('rname').value,password:document.getElementById('rpass').value});if(r.ok)await finish(r.token);else document.getElementById('rerr').textContent=r.error}
function showRegister(){document.getElementById('form').style.display='none';document.getElementById('reg').style.display='block'}
function showLogin(){document.getElementById('reg').style.display='none';document.getElementById('form').style.display='block'}
</script></html>`);
    }

    try {
      // --- Auth: register / login / device flow ---
      if (path === '/api/auth/register' && method === 'POST') {
        const b = await body(req);
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        if (!email.includes('@') || password.length < 6) return err('邮箱或密码不合法（密码至少 6 位）');
        const exists = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
        if (exists) return err('邮箱已注册', 409);
        const id = randomId(8);
        const hash = await hashPassword(password);
        await env.DB.prepare('INSERT INTO users (id,email,display_name,password_hash,created_at) VALUES (?,?,?,?,?)')
          .bind(id, email, String(b.display_name || email.split('@')[0]), hash, Date.now()).run();
        const token = await signToken({ sub: id }, env.JWT_SECRET);
        return json({ ok: true, token, user: { id, email } }, 201);
      }
      if (path === '/api/auth/login' && method === 'POST') {
        const b = await body(req);
        const email = String(b.email || '').trim().toLowerCase();
        const row = await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
        if (!row || !(await verifyPassword(String(b.password || ''), row.password_hash))) return err('邮箱或密码错误', 401);
        const token = await signToken({ sub: row.id }, env.JWT_SECRET);
        return json({ ok: true, token, user: { id: row.id, email: row.email, display_name: row.display_name } });
      }
      if (path === '/api/auth/device/start' && method === 'POST') {
        const b = await body(req);
        const key = randomId(16);
        const now = Date.now();
        await env.DB.prepare('INSERT INTO auth_sessions (key,user_id,status,device_name,created_at,expires_at) VALUES (?,NULL,\'pending\',?,?,?)')
          .bind(key, String(b.device_name || '新设备').slice(0, 64), now, now + 600000).run();
        return json({ ok: true, key, login_url: `https://${url.host}/login?key=${key}`, expires_in: 600 });
      }
      if (path === '/api/auth/device/poll' && method === 'GET') {
        const key = url.searchParams.get('key') || '';
        const s = await env.DB.prepare('SELECT * FROM auth_sessions WHERE key=?').bind(key).first();
        if (!s) return err('授权码无效', 404);
        if (s.status !== 'done') return json({ ok: true, status: s.status });
        const user = await env.DB.prepare('SELECT id,email,display_name FROM users WHERE id=?').bind(s.user_id).first();
        const token = await signToken({ sub: user.id }, env.JWT_SECRET);
        return json({ ok: true, status: 'done', token, user });
      }
      if (path === '/api/auth/device/approve' && method === 'POST') {
        const b = await body(req);
        let tok = String(b.token || '');
        const authHdr = req.headers.get('Authorization') || '';
        if (!tok && authHdr.startsWith('Bearer ')) tok = authHdr.slice(7);
        const claims = await verifyToken(tok, env.JWT_SECRET);
        if (!claims) return err('登录无效', 401);
        const s = await env.DB.prepare('SELECT * FROM auth_sessions WHERE key=?').bind(String(b.key || '')).first();
        if (!s || s.expires_at < Date.now()) return err('授权码已过期', 410);
        await env.DB.prepare('UPDATE auth_sessions SET user_id=?, status=\'done\' WHERE key=?').bind(claims.sub, b.key).run();
        return json({ ok: true });
      }

      const user = await auth(req, env);
      if (!user) return err('请先登录', 401);
      if (path === '/api/me') return json({ ok: true, user });

      // --- Networks ---
      if (path === '/api/networks' && method === 'GET') {
        const rows = await env.DB.prepare(`
          SELECT n.*, m.role AS my_role FROM networks n
          JOIN members m ON m.network_id=n.id AND m.user_id=? ORDER BY n.created_at DESC
        `).bind(user.id).all();
        return json({ ok: true, networks: rows.results || [] });
      }
      if (path === '/api/networks' && method === 'POST') {
        const b = await body(req);
        const name = String(b.name || '').trim();
        if (!name || name.length > 64) return err('网络名不能为空且不超过 64 字符');
        const id = randomId(8);
        const secret = randomId(16);
        await env.DB.prepare('INSERT INTO networks (id,name,secret,owner_id,created_at) VALUES (?,?,?,?,?)')
          .bind(id, name, secret, user.id, Date.now()).run();
        await env.DB.prepare('INSERT INTO members (network_id,user_id,role,created_at) VALUES (?,?,\'owner\',?)')
          .bind(id, user.id, Date.now()).run();
        return json({ ok: true, network: { id, name, secret, owner_id: user.id } }, 201);
      }
      if (path.startsWith('/api/networks/') && path.endsWith('/join') && method === 'POST') {
        const netId = path.split('/')[3];
        const b = await body(req);
        const nodeName = String(b.node_name || user.display_name || user.email).slice(0, 64);
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id=?').bind(netId).first();
        if (!net) return err('网络不存在', 404);
        const member = await env.DB.prepare('SELECT * FROM members WHERE network_id=? AND user_id=?').bind(netId, user.id).first();
        if (!member) return err('你不在该网络中，请先用邀请码加入', 403);
        const virtualIp = member.virtual_ip || `10.126.${(parseInt(netId.slice(0,2),16)%200)+10}.${(parseInt(netId.slice(2,4),16)%240)+10}`;
        await env.DB.prepare('UPDATE members SET virtual_ip=?, node_name=?, online=1, last_seen=? WHERE network_id=? AND user_id=?')
          .bind(virtualIp, nodeName, Date.now(), netId, user.id).run();
        const devId = `${user.id}:${nodeName}`.slice(0, 64);
        await env.DB.prepare(`INSERT INTO devices (id,user_id,network_id,node_name,virtual_ip,hostname,os,online,last_seen,created_at)
          VALUES (?,?,?,?,?,?,?,1,?,?) ON CONFLICT(id) DO NOTHING`).bind(
          devId, user.id, netId, nodeName, virtualIp, String(b.hostname || ''), String(b.os || ''), Date.now(), Date.now()
        ).run();
        return json({
          ok: true, device_id: devId,
          network_name: `dn-${net.id}`, network_secret: net.secret, virtual_ipv4: virtualIp,
          relay_nodes: (env.RELAY_NODES || 'tcp://183.66.27.22:39409').split(',').map(s => s.trim()).filter(Boolean),
          node_list_url: env.NODE_LIST_URL || 'https://terracotta.glavo.site/nodes',
        });
      }

      // --- Invitations ---
      if (path === '/api/invites' && method === 'POST') {
        const b = await body(req);
        const netId = String(b.network_id || '');
        const m = await env.DB.prepare('SELECT role FROM members WHERE network_id=? AND user_id=?').bind(netId, user.id).first();
        if (!m || (m.role !== 'owner' && m.role !== 'admin')) return err('只有管理员可邀请', 403);
        const code = randomId(12);
        const expires = Date.now() + (Number(b.ttl_hours) || 72) * 3600000;
        await env.DB.prepare('INSERT INTO invites (code,network_id,created_by,expires_at) VALUES (?,?,?,?)')
          .bind(code, netId, user.id, expires).run();
        return json({ ok: true, code, invite_url: `https://${url.host}/invite/${code}`, expires_at: expires }, 201);
      }
      if (path === '/api/invites/redeem' && method === 'POST') {
        const b = await body(req);
        const inv = await env.DB.prepare('SELECT * FROM invites WHERE code=?').bind(String(b.code || '').trim()).first();
        if (!inv) return err('邀请码无效', 404);
        if (inv.used_at) return err('邀请码已使用', 409);
        if (inv.expires_at < Date.now()) return err('邀请码已过期', 410);
        const exists = await env.DB.prepare('SELECT role FROM members WHERE network_id=? AND user_id=?').bind(inv.network_id, user.id).first();
        if (!exists) {
          const c = await env.DB.prepare('SELECT COUNT(*) AS c FROM members WHERE network_id=?').bind(inv.network_id).first();
          const ip = `10.126.${(parseInt(inv.network_id.slice(0,2),16)%200)+10}.${(Number(c?.c||0)+10)%240+10}`;
          await env.DB.prepare('INSERT INTO members (network_id,user_id,role,virtual_ip,created_at) VALUES (?,?,\'member\',?,?)')
            .bind(inv.network_id, user.id, ip, Date.now()).run();
        }
        await env.DB.prepare('UPDATE invites SET used_at=? WHERE code=?').bind(Date.now(), inv.code).run();
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id=?').bind(inv.network_id).first();
        return json({ ok: true, network_id: net.id, network_name: net.name });
      }
      if (path === '/api/invites/list' && method === 'GET') {
        const netId = url.searchParams.get('network_id') || '';
        const rows = netId
          ? await env.DB.prepare('SELECT code,network_id,expires_at,used_at FROM invites WHERE created_by=? AND network_id=? ORDER BY expires_at DESC LIMIT 50').bind(user.id, netId).all()
          : await env.DB.prepare('SELECT code,network_id,expires_at,used_at FROM invites WHERE created_by=? ORDER BY expires_at DESC LIMIT 50').bind(user.id).all();
        return json({ ok: true, invites: rows.results || [] });
      }

      // --- Admin panel data: machines, IPs, traffic ---
      if (path === '/api/admin/overview' && method === 'GET') {
        const nets = await env.DB.prepare(`SELECT n.*, m.role AS my_role FROM networks n JOIN members m ON m.network_id=n.id AND m.user_id=?`).bind(user.id).all();
        const ids = (nets.results || []).map(n => n.id);
        let devices = [];
        if (ids.length) {
          const placeholders = ids.map(() => '?').join(',');
          const rows = await env.DB.prepare(`SELECT d.*, u.email FROM devices d JOIN users u ON u.id=d.user_id WHERE d.network_id IN (${placeholders}) ORDER BY d.online DESC, d.last_seen DESC`).bind(...ids).all();
          devices = (rows.results || []).map(d => ({
            ...d,
            peers: (() => { try { return JSON.parse(d.peers_json); } catch { return []; } })(),
            online: d.online && (Date.now() - d.last_seen < 180000) ? 1 : 0,
          }));
        }
        return json({
          ok: true, user,
          networks: nets.results || [],
          devices,
          online_count: devices.filter(d => d.online).length,
          total_rx: devices.reduce((a, d) => a + (d.rx_bytes || 0), 0),
          total_tx: devices.reduce((a, d) => a + (d.tx_bytes || 0), 0),
        });
      }
      if (path === '/api/status' && method === 'GET') {
        const nets = await env.DB.prepare(`SELECT n.id FROM networks n JOIN members m ON m.network_id=n.id AND m.user_id=?`).bind(user.id).all();
        const ids = (nets.results || []).map(n => n.id);
        let online = 0;
        if (ids.length) {
          const ph = ids.map(() => '?').join(',');
          const r = await env.DB.prepare(`SELECT COUNT(*) AS c FROM devices WHERE network_id IN (${ph}) AND online=1 AND last_seen>?`).bind(...ids, Date.now() - 180000).first();
          online = r?.c || 0;
        }
        return json({ ok: true, email: user.email, online_count: online, network_count: ids.length, portal: PORTAL });
      }
      if (path === '/api/heartbeat' && method === 'POST') {
        const b = await body(req);
        let netId = String(b.network_id || '');
        if (!netId) {
          const first = await env.DB.prepare('SELECT network_id FROM members WHERE user_id=? ORDER BY created_at LIMIT 1').bind(user.id).first();
          netId = first?.network_id || '';
        }
        const devId = String(b.device_id || b.node_name || user.id).slice(0, 64);
        await env.DB.prepare(`INSERT INTO devices (id,user_id,network_id,node_name,virtual_ip,hostname,os,online,rx_bytes,tx_bytes,peers_json,last_seen,created_at)
          VALUES (?,?,?,?,?,'','',1,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET virtual_ip=excluded.virtual_ip, node_name=excluded.node_name,
            online=1, rx_bytes=excluded.rx_bytes, tx_bytes=excluded.tx_bytes,
            peers_json=excluded.peers_json, last_seen=excluded.last_seen`)
          .bind(devId, user.id, netId, String(b.node_name || 'device').slice(0,64),
            String(b.virtual_ip || '').slice(0,64), Number(b.rx_bytes || 0), Number(b.tx_bytes || 0),
            JSON.stringify(b.peers || []), Date.now(), Date.now()).run();
        await env.DB.prepare('UPDATE members SET online=1, last_seen=?, node_name=COALESCE(?,node_name), virtual_ip=COALESCE(?,virtual_ip) WHERE user_id=? AND network_id=?')
          .bind(Date.now(), b.node_name ? String(b.node_name).slice(0,64) : null, b.virtual_ip ? String(b.virtual_ip).slice(0,64) : null, user.id, netId).run();
        return json({ ok: true });
      }

      return err('未找到接口', 404);
    } catch (e) {
      return err('服务器错误: ' + String(e?.message || e), 500);
    }
  },
};

// Additional raw download endpoints served from this Worker (CF-accelerated)

export default worker;
