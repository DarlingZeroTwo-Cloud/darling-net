// Tailscale-style admin console
export function adminPage() {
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
