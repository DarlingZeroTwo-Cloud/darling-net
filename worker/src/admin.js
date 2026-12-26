import { icon, M3_CSS } from './theme.js';



// Material 3 admin console
export function adminPage() {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>管理面板 — darling-net</title><style>${M3_CSS}</style></head><body>
<header class="m3-bar"><div class="wrap">
  <a class="m3-brand" href="/"><span class="mark">${icon('logo', 20)}</span>darling-net</a>
  <nav class="m3-nav">
    <button class="active" onclick="tab('devices',this)">${icon('devices',18)}<span>设备</span></button>
    <button onclick="tab('networks',this)">${icon('network',18)}<span>网络</span></button>
    <button onclick="tab('invites',this)">${icon('invite',18)}<span>邀请</span></button>
    <button onclick="tab('settings',this)">${icon('settings',18)}<span>设置</span></button>
    <a href="/downloads">${icon('download',18)}<span>下载</span></a>
    <button onclick="logout()" title="退出">${icon('logout',18)}</button>
  </nav>
</div></header>
<div class="wrap" style="padding-top:28px;padding-bottom:48px">
  <div class="m3-row" style="justify-content:space-between;margin-bottom:24px">
    <div><h1 class="m3-headline" style="margin:0">管理面板</h1>
      <p class="m3-body" style="margin:4px 0 0">在线设备、虚拟 IP、流量走向与网络管理 · 每 8 秒自动刷新</p></div>
    <span class="m3-chip success" id="user-chip">${icon('person', 14)}已连接</span>
  </div>

  <div class="m3-metrics">
    <div class="m3-metric"><div class="ic">${icon('devices', 22)}</div><div><div class="k">在线设备</div><div class="v" id="s-online">0 <small>/ 0 台</small></div></div></div>
    <div class="m3-metric"><div class="ic">${icon('network', 22)}</div><div><div class="k">我的网络</div><div class="v" id="s-nets">0 <small>个</small></div></div></div>
    <div class="m3-metric"><div class="ic">${icon('download', 22)}</div><div><div class="k">总接收 ↓</div><div class="v" id="s-rx">0 <small>B</small></div></div></div>
    <div class="m3-metric"><div class="ic">${icon('chart', 22)}</div><div><div class="k">总发送 ↑</div><div class="v" id="s-tx">0 <small>B</small></div></div></div>
  </div>

  <div class="m3-tab show" id="tab-devices">
    <div class="m3-card elevated">
      <div class="m3-row" style="justify-content:space-between;margin-bottom:16px">
        <h3 style="margin:0"><span class="lead">${icon('devices', 20)}</span>设备列表</h3>
        <button class="m3-btn outlined sm" onclick="load()">${icon('refresh',16)}刷新</button>
      </div>
      <div style="overflow:auto"><table class="m3-table"><thead><tr>
        <th>机器名</th><th>虚拟 IP</th><th>状态</th><th>所属网络</th><th>接收 ↓</th><th>发送 ↑</th><th>最近在线</th><th>流量走向</th><th></th>
      </tr></thead><tbody id="devices"></tbody></table></div>
    </div>
  </div>

  <div class="m3-tab" id="tab-networks">
    <div class="m3-card" style="margin-bottom:16px"><h3><span class="lead">${icon('add', 20)}</span>创建网络</h3>
      <div class="m3-row" style="align-items:flex-end">
        <div class="m3-field" style="flex:1;min-width:240px"><label>网络名称</label>
          <input class="m3-input" id="netname" placeholder="例如：我的家庭网"></div>
        <button class="m3-btn" onclick="createNet()">${icon('add',18)}创建网络</button>
      </div>
    </div>
    <div class="m3-card elevated"><h3><span class="lead">${icon('network', 20)}</span>已加入的网络</h3><div id="nets"></div></div>
  </div>

  <div class="m3-tab" id="tab-invites">
    <div class="m3-card" style="margin-bottom:16px"><h3><span class="lead">${icon('invite', 20)}</span>生成邀请链接</h3>
      <div class="m3-row" style="align-items:flex-end">
        <div class="m3-field" style="flex:1;min-width:240px"><label>选择网络</label>
          <select class="m3-select" id="invnet"></select></div>
        <button class="m3-btn" onclick="createInvite()">${icon('invite',18)}生成并复制</button>
      </div>
      <p class="m3-body" style="margin-top:14px;font-size:13px">对方打开链接后登录或注册，点「接受邀请」即自动加入并连接。</p>
    </div>
    <div class="m3-card elevated"><h3><span class="lead">${icon('key', 20)}</span>邀请码记录</h3><div id="invites"></div></div>
  </div>

  <div class="m3-tab" id="tab-settings">
    <div class="m3-card" style="margin-bottom:16px"><h3><span class="lead">${icon('key', 20)}</span>访问密钥</h3>
      <p class="m3-body">密钥长期有效，可用于登录客户端、脚本与自动化调用，等价于账号权限。</p>
      <div class="m3-field"><label>密钥名称</label><input class="m3-input" id="keyname" placeholder="例如：电脑 / 手机 / 服务器"></div>
      <button class="m3-btn" style="margin-top:12px" onclick="createKey()">${icon('add',18)}创建密钥</button>
      <div id="keys" style="margin-top:16px"></div>
    </div>
    <div class="m3-card" style="margin-bottom:16px"><h3><span class="lead">${icon('terminal', 20)}</span>客户端命令</h3>
      <pre class="m3-code"><code>darling-net login        # 浏览器授权登录
darling-net add          # 添加账号
darling-net switch       # 切换账号
darling-net accounts     # 列出账号
darling-net logout       # 退出当前账号
darling-net status       # 连接状态与虚拟 IP
darling-net list         # 在线设备列表
darling-net ip           # 虚拟 IP
darling-net up / down    # 启停守护进程
darling-net admin        # 打开管理面板</code></pre>
    </div>
    <div class="m3-card"><h3><span class="lead">${icon('download', 20)}</span>安装与源码</h3>
      <div class="m3-row">
        <a class="m3-btn tonal" href="/downloads">${icon('download',18)}下载与安装</a>
        <a class="m3-btn outlined" href="https://gh.darling02.de5.net/DarlingZeroTwo-Cloud/darling-net" target="_blank">${icon('launch',18)}代码仓库</a>
      </div>
    </div>
  </div>
</div>
<div class="m3-toast" id="toast"></div>
<script>
const TOKEN=localStorage.getItem('dn_token')||(document.cookie.match(/(?:^|;\\s*)dn_token=([^;]+)/)||[])[1];
if(!TOKEN) location.href='/login?key=web';
function toast(m){const t=document.getElementById('toast');t.innerHTML='${icon("check",18)}'+esc(m);t.style.display='flex';setTimeout(()=>t.style.display='none',3200)}
function tab(name,btn){document.querySelectorAll('.m3-tab').forEach(x=>x.classList.remove('show'));document.getElementById('tab-'+name).classList.add('show');document.querySelectorAll('.m3-nav button').forEach(x=>x.classList.remove('active'));if(btn)btn.classList.add('active')}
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
  document.getElementById('s-rx').innerHTML=fmt(d.total_rx)+' <small>累计</small>';
  document.getElementById('s-tx').innerHTML=fmt(d.total_tx)+' <small>累计</small>';
  const tb=document.getElementById('devices');
  if(!(d.devices||[]).length){tb.innerHTML='<tr><td colspan="9" class="m3-empty">暂无设备，运行 <code>darling-net login</code> 后会自动出现在这里</td></tr>'}
  else tb.innerHTML=d.devices.map(x=>{
    const peers=(x.peers||[]).map(p=>'<div>⇄ <b>'+esc(p.hostname)+'</b> · ↓'+fmt(p.rx_bytes)+' ↑'+fmt(p.tx_bytes)+' · '+esc(p.lat_ms||'-')+'ms · '+esc(p.proto||'-')+'</div>').join('');
    return '<tr><td><span class="m3-dot '+(x.online?'on':'off')+'"></span><b>'+esc(x.node_name)+'</b></td><td class="mono">'+(x.virtual_ip?'<span class="m3-chip">'+esc(x.virtual_ip)+'</span>':'-')+'</td><td>'+(x.online?'<span class="m3-chip success">在线</span>':'<span class="m3-chip outlined">离线</span>')+'</td><td class="mono">'+esc((x.network_id||'').slice(0,14))+'</td><td class="mono">'+fmt(x.rx_bytes)+'</td><td class="mono">'+fmt(x.tx_bytes)+'</td><td>'+ago(x.last_seen)+'</td><td>'+(peers||'<span style="color:var(--md-sys-color-outline)">暂无对端</span>')+'</td><td><button class="m3-btn text sm" onclick="removeDevice('+esc(x.id)+')" title="移除">'+'${icon("trash",16)}'+'</button></td></tr>';
  }).join('');
  const ks=await api('/api/keys');
  document.getElementById('keys').innerHTML=(ks.keys||[]).length
    ? ks.keys.map(k=>'<div class="m3-row"><div><b>'+esc(k.name)+'</b><div class="m3-sub"><div class="m3-code" style="margin:6px 0;word-break:break-all">'+esc(k.secret||k.prefix+'••••')+'</div>'+new Date(k.created_at).toLocaleString('zh-CN')+(k.last_used?' · 最近使用 '+new Date(k.last_used).toLocaleString('zh-CN'):' · 未使用')+'</div></div><div style="display:flex;gap:8px"><button class="m3-btn outlined sm" onclick="copyText('+JSON.stringify(k.secret||'')+')">复制</button><button class="m3-btn outlined sm" onclick="revokeKey('+esc(k.id)+')">撤销</button></div></div>').join('')
    : '<p class="m3-body">暂无密钥</p>';
  const ns=await api('/api/networks');
  if(ns.ok){
    document.getElementById('s-nets').innerHTML=ns.networks.length+' <small>个</small>';
    document.getElementById('nets').innerHTML=ns.networks.length?ns.networks.map(n=>'<div class="m3-row" style="padding:14px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)"><div style="flex:1"><b>'+esc(n.name)+'</b> <span class="m3-chip outlined">'+esc(n.my_role)+'</span><div class="mono" style="color:var(--md-sys-color-on-surface-variant);margin-top:4px">'+esc(n.id)+'</div></div><button class="m3-btn tonal sm" onclick="copyInvite('+n.id+')">'+'${icon("invite",15)}生成邀请'+'</button><button class="m3-btn text sm" onclick="removeNetwork('+n.id+')">'+'${icon("trash",16)}'+'</button></div>').join(''):'<div class="m3-empty">还没有网络，先创建一个</div>';
    const sel=document.getElementById('invnet');const cur=sel.value;
    sel.innerHTML=ns.networks.map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');
    if(cur)sel.value=cur;
  }
  const iv=await api('/api/invites/list');
  if(iv.ok){
    document.getElementById('invites').innerHTML=(iv.invites||[]).length?iv.invites.map(i=>'<div class="m3-row" style="padding:12px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)"><div class="mono" style="flex:1">'+esc(i.code)+'</div><span class="m3-chip '+(i.used_at?'outlined':'success')+'">'+(i.used_at?'已使用':'有效')+'</span><button class="m3-btn outlined sm" onclick="copyText('+location.origin+'/invite/'+i.code+')">'+'${icon("copy",15)}复制链接'+'</button><button class="m3-btn text sm" onclick="revokeInvite('+i.code+')">'+'${icon("trash",16)}'+'</button></div>').join(''):'<div class="m3-empty">暂无邀请码</div>';
  }
}
async function createKey(){const name=document.getElementById('keyname').value.trim();const r=await api('/api/keys','POST',{name});if(!r.ok)return toast(r.error);
  document.getElementById('keyname').value='';
  const box=document.createElement('div');box.className='m3-card';box.style.cssText='margin-top:12px;border:2px solid #6750a4';
  box.innerHTML='<b>新密钥已生成</b><div class="m3-code" style="margin:10px 0;word-break:break-all">'+esc(r.key)+'</div><button class="m3-btn sm" onclick="copyText('+JSON.stringify(r.key)+')">复制密钥</button>';
  document.getElementById('keys').prepend(box);toast('密钥已创建');load()}
async function revokeKey(id){if(!confirm('撤销该密钥？使用它的客户端将立即失效。'))return;const r=await api('/api/keys/'+encodeURIComponent(id),'DELETE');toast(r.ok?'已撤销':r.error);load()}
async function copyText(s){try{await navigator.clipboard.writeText(s);toast('已复制：'+s)}catch{toast(s)}}
async function createNet(){const name=document.getElementById('netname').value.trim();if(!name)return toast('请输入网络名称');const r=await api('/api/networks','POST',{name});toast(r.ok?'网络已创建':r.error);document.getElementById('netname').value='';load()}
async function createInvite(){const nid=document.getElementById('invnet').value;if(!nid)return toast('请先创建网络');const r=await api('/api/invites','POST',{network_id:nid});if(r.ok)copyText(r.invite_url);else toast(r.error);load()}
async function copyInvite(nid){document.getElementById('invnet').value=nid;tab('invites',document.querySelectorAll('.m3-nav button')[2]);await createInvite()}
async function removeDevice(id){if(!confirm('移除该设备？'))return;const r=await api('/api/admin/devices/'+encodeURIComponent(id),'DELETE');toast(r.ok?'已移除':r.error);load()}
async function removeNetwork(id){if(!confirm('退出该网络？'))return;const r=await api('/api/networks/'+encodeURIComponent(id),'DELETE');toast(r.ok?'已退出':r.error);load()}
async function revokeInvite(code){const r=await api('/api/invites/'+encodeURIComponent(code),'DELETE');toast(r.ok?'已撤销':r.error);load()}
load();setInterval(load,8000);
</script></body></html>`;
}
