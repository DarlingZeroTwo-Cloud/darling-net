// Admin console HTML served at /admin — Tailscale-like machines view.
export function adminPage() {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>darling-net 管理面板</title>
<style>
:root{--bg:#0b1120;--card:#162033;--line:#273449;--txt:#e5edf7;--dim:#8fa3bf;--blue:#3b82f6;--green:#22c55e;--red:#ef4444}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--txt)}
header{display:flex;align-items:center;justify-content:space-between;padding:16px 28px;border-bottom:1px solid var(--line);background:#0f172a}
header h1{margin:0;font-size:19px;letter-spacing:.3px}.badge{background:#1d4ed8;color:#fff;font-size:11px;padding:3px 8px;border-radius:99px;margin-left:8px}
main{max-width:1180px;margin:0 auto;padding:26px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:24px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px}
.stat .k{color:var(--dim);font-size:12px}.stat .v{font-size:26px;font-weight:700;margin-top:6px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:20px}
.panel h2{margin:0 0 14px;font-size:16px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)}
th{color:var(--dim);font-weight:500;font-size:12px}tr:last-child td{border:0}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}.on{background:var(--green)}.off{background:var(--red)}
.mono{font-family:ui-monospace,monospace;color:#93c5fd}
form{display:flex;gap:8px;flex-wrap:wrap}input,select,button{padding:9px 12px;border-radius:8px;border:1px solid var(--line);background:#0f172a;color:var(--txt);font-size:13px}
button{background:var(--blue);border:0;cursor:pointer;font-weight:600}button:hover{filter:brightness(1.12)}
button.ghost{background:#24324a}.muted{color:var(--dim);font-size:13px}.msg{margin-top:10px;font-size:13px;color:#fbbf24}
a{color:#60a5fa;text-decoration:none}.flow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pill{background:#1e293b;border:1px solid var(--line);border-radius:6px;padding:3px 8px;font-size:12px}
</style></head><body>
<header><div><h1>🛡️ darling-net <span class="badge">Tailscale-style Mesh VPN</span></h1></div>
<div><span id="who" class="muted"></span> <button class="ghost" onclick="logout()">退出</button></div></header>
<main>
<div class="stats">
 <div class="stat"><div class="k">在线机器</div><div class="v" id="s-online">0</div></div>
 <div class="stat"><div class="k">网络数量</div><div class="v" id="s-nets">0</div></div>
 <div class="stat"><div class="k">总接收 ↓</div><div class="v" id="s-rx">0 B</div></div>
 <div class="stat"><div class="k">总发送 ↑</div><div class="v" id="s-tx">0 B</div></div>
</div>

<div class="panel"><h2>我的网络</h2>
 <form onsubmit="createNet(event)"><input id="netname" placeholder="新网络名称" required>
 <button>创建网络</button></form>
 <div id="nets" style="margin-top:14px"></div></div>

<div class="panel"><h2>邀请成员</h2>
 <form onsubmit="makeInvite(event)"><select id="inv-net"></select><button>生成邀请码</button></form>
 <div id="invites" style="margin-top:12px"></div></div>

<div class="panel"><h2>机器列表 / 在线 IP / 流量走向</h2>
 <table><thead><tr><th>状态</th><th>机器名</th><th>账号</th><th>虚拟 IP</th><th>所属网络</th><th>接收 ↓</th><th>发送 ↑</th><th>流量走向 / 对端</th><th>最近在线</th></tr></thead>
 <tbody id="devices"></tbody></table></div>
<div id="msg" class="msg"></div>
</main>
<script>
const TOKEN=localStorage.getItem('dn_token')||(document.cookie.match(/(?:^|;\s*)dn_token=([^;]+)/)||[])[1];
if(!TOKEN) location.href='/login?key=web';
const H={'Content-Type':'application/json','Authorization':'Bearer '+TOKEN};
function fmt(n){n=Number(n)||0;if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';if(n<1073741824)return (n/1048576).toFixed(1)+' MB';return (n/1073741824).toFixed(2)+' GB'}
function ago(t){if(!t)return '-';const s=Math.floor((Date.now()-t)/1000);if(s<60)return s+'秒前';if(s<3600)return Math.floor(s/60)+'分钟前';if(s<86400)return Math.floor(s/3600)+'小时前';return Math.floor(s/86400)+'天前'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function api(p,b){const r=await fetch(p,{method:b?'POST':'GET',headers:H,body:b?JSON.stringify(b):undefined});return r.json()}
function logout(){localStorage.removeItem('dn_token');document.cookie='dn_token=;path=/;max-age=0';location.href='/login?key=web'}
async function load(){
 const d=await api('/api/admin/overview');
 if(!d.ok){document.getElementById('msg').textContent=d.error||'加载失败';return}
 document.getElementById('who').textContent=d.user.email;
 document.getElementById('s-online').textContent=d.online_count;
 document.getElementById('s-nets').textContent=d.networks.length;
 document.getElementById('s-rx').textContent=fmt(d.total_rx);
 document.getElementById('s-tx').textContent=fmt(d.total_tx);
 const netMap={};d.networks.forEach(n=>netMap[n.id]=n.name);
 document.getElementById('nets').innerHTML=d.networks.length?d.networks.map(n=>
  '<div class="muted">📁 <b>'+esc(n.name)+'</b> · ID <span class="mono">'+esc(n.id)+'</span> · 角色 '+esc(n.my_role)+'</div>').join(''):'<div class="muted">还没有网络，先创建一个</div>';
 const sel=document.getElementById('inv-net');
 sel.innerHTML=d.networks.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.name)+'</option>').join('');
 document.getElementById('devices').innerHTML=d.devices.length?d.devices.map(x=>{
  let flow='<span class="muted">暂无对端流量</span>';
  if(x.peers&&x.peers.length)flow=x.peers.slice(0,3).map(p=>'<span class="pill">'+esc(p.hostname||p.ip||'peer')+' ↓'+fmt(p.rx_bytes)+' ↑'+fmt(p.tx_bytes)+'</span>').join(' ');
  return '<tr><td><span class="dot '+(x.online?'on':'off')+'"></span>'+(x.online?'在线':'离线')+'</td>'+
   '<td>'+esc(x.node_name)+'</td><td class="muted">'+esc(x.email||'')+'</td><td class="mono">'+esc(x.virtual_ip||'-')+'</td>'+
   '<td>'+esc(netMap[x.network_id]||x.network_id)+'</td><td>'+fmt(x.rx_bytes)+'</td><td>'+fmt(x.tx_bytes)+'</td>'+
   '<td><div class="flow">'+flow+'</div></td><td class="muted">'+ago(x.last_seen)+'</td></tr>'
 }).join(''):'<tr><td colspan="9" class="muted">还没有设备接入，先在客户端运行 darling-net login</td></tr>';
 if(d.networks.length){const r=await api('/api/invites/list?network_id='+encodeURIComponent(sel.value));
  document.getElementById('invites').innerHTML=(r.invites||[]).map(i=>'<div class="muted">🎟 <span class="mono">'+esc(i.code)+'</span> '+(i.used_at?'<span style="color:#22c55e">已使用</span>':'<span style="color:#fbbf24">待使用</span>')+'</div>').join('')||'<div class="muted">暂无邀请码</div>'}
}
async function createNet(e){e.preventDefault();const r=await api('/api/networks',{name:document.getElementById('netname').value});if(r.ok){document.getElementById('netname').value='';document.getElementById('msg').textContent='网络已创建';load()}else document.getElementById('msg').textContent=r.error}
async function makeInvite(e){e.preventDefault();const r=await api('/api/invites',{network_id:document.getElementById('inv-net').value});if(r.ok){document.getElementById('msg').textContent='邀请码: '+r.code+'  ('+r.invite_url+')';load()}else document.getElementById('msg').textContent=r.error}
document.getElementById('inv-net').onchange=load;
load();setInterval(load,8000);
</script></body></html>`;
}
