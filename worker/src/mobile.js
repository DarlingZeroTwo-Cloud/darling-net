import { icon, M3_CSS } from './theme.js';

// Mobile client UI (Material 3), embedded in the Android app WebView.
export function mobilePage() {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>darling-net</title><style>${M3_CSS}
body{padding-bottom:84px}
.m3-nav-bottom{position:fixed;bottom:0;left:0;right:0;height:72px;display:flex;align-items:center;justify-content:space-around;
 background:var(--md-sys-color-surface-container);border-top:1px solid var(--md-sys-color-outline-variant);z-index:30}
.m3-nav-bottom button{display:flex;flex-direction:column;align-items:center;gap:4px;border:0;background:transparent;
 color:var(--md-sys-color-on-surface-variant);font-size:11px;padding:8px 16px;border-radius:var(--md-sys-shape-corner-full);cursor:pointer}
.m3-nav-bottom button.active{color:var(--md-sys-color-primary)}
.m3-nav-bottom button.active .pill{background:var(--md-sys-color-secondary-container);padding:6px 18px;border-radius:var(--md-sys-shape-corner-full)}
.m3-card{margin-bottom:14px;padding:20px}
.hero{text-align:center;padding:28px 0 18px}
.hero .mark{width:64px;height:64px;margin:0 auto 16px;border-radius:var(--md-sys-shape-corner-lg);
 background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);display:grid;place-items:center}
.hero h1{margin:0;font-size:24px;font-weight:600}
.switch-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0}
.m3-switch{width:52px;height:32px;border-radius:var(--md-sys-shape-corner-full);background:var(--md-sys-color-outline);
 border:0;position:relative;cursor:pointer;transition:background .2s;flex-shrink:0}
.m3-switch::after{content:'';position:absolute;width:24px;height:24px;border-radius:50%;background:var(--md-sys-color-surface-container-highest);
 top:4px;left:4px;transition:transform .2s}
.m3-switch.on{background:var(--md-sys-color-primary)}
.m3-switch.on::after{transform:translateX(20px);background:var(--md-sys-color-on-primary)}
#auth{display:none;min-height:100vh;display:none;align-items:center;justify-content:center}
#auth.show{display:flex}
#main{display:none}
#main.show{display:block}
</style></head><body>

<div id="auth">
  <div class="m3-card elev" style="width:min(420px,92vw);padding:32px">
    <div class="hero" style="padding:0 0 20px"><div class="mark">${icon('logo',32)}</div><h1>darling-net</h1>
      <p class="m3-body" style="margin:8px 0 0">免费虚拟组网 · 浏览器授权登录</p></div>
    <button class="m3-btn" style="width:100%" onclick="browserLogin()">${icon('launch',18)}打开浏览器登录</button>
    <p class="m3-body" style="margin-top:16px;font-size:12px;text-align:center">或在下方直接输入已登录的令牌</p>
    <div class="m3-field" style="margin-top:10px"><label>访问令牌</label><input class="m3-input" id="tok" placeholder="粘贴 token"></div>
    <button class="m3-btn outlined" style="width:100%;margin-top:12px" onclick="saveToken()">${icon('check',18)}保存并进入</button>
  </div>
</div>

<div id="main" class="wrap" style="padding-top:24px">
  <div class="hero"><div class="mark">${icon('logo',32)}</div><h1 id="machine-name">我的设备</h1>
    <p class="m3-body" id="vpn-state" style="margin-top:6px">未连接</p></div>

  <div class="m3-card elev">
    <div class="switch-row">
      <div><b>虚拟组网</b><div class="m3-body" style="font-size:12px">开启后本机加入虚拟网络</div></div>
      <button class="m3-switch" id="sw" onclick="toggleVpn()"></button>
    </div>
    <div class="m3-row" style="margin-top:12px">
      <button class="m3-btn sm" onclick="Native.requestVpn()">${icon('shield',15)}申请 VPN 权限</button>
      <button class="m3-btn outlined sm" onclick="refresh()">${icon('refresh',15)}刷新</button>
    </div>
  </div>

  <div class="m3-metrics" style="grid-template-columns:repeat(2,1fr)">
    <div class="m3-metric"><div class="ic">${icon('devices',20)}</div><div><div class="k">在线设备</div><div class="v" id="s-online">0</div></div></div>
    <div class="m3-metric"><div class="ic">${icon('network',20)}</div><div><div class="k">我的网络</div><div class="v" id="s-nets">0</div></div></div>
  </div>

  <div class="m3-tab show" id="tab-devices">
    <div class="m3-card"><h3><span class="lead">${icon('devices',20)}</span>设备</h3><div id="devices"></div></div>
  </div>
  <div class="m3-tab" id="tab-networks">
    <div class="m3-card"><h3><span class="lead">${icon('add',20)}</span>创建网络</h3>
      <div class="m3-field"><label>网络名称</label><input class="m3-input" id="netname" placeholder="例如：我的家庭网"></div>
      <button class="m3-btn" style="width:100%;margin-top:12px" onclick="newNet()">${icon('add',18)}创建网络</button>
    </div>
    <div class="m3-card"><h3><span class="lead">${icon('network',20)}</span>我的网络</h3><div id="nets"></div></div>
  </div>
  <div class="m3-tab" id="tab-invites">
    <div class="m3-card"><h3><span class="lead">${icon('invite',20)}</span>邀请</h3>
      <div class="m3-field" style="margin-bottom:12px"><label>选择网络</label><select class="m3-select" id="invnet"></select></div>
      <button class="m3-btn" style="width:100%" onclick="newInvite()">${icon('add',18)}生成邀请链接</button>
      <div id="invites" style="margin-top:16px"></div>
    </div>
  </div>
  <div class="m3-tab" id="tab-me">
    <div class="m3-card"><h3><span class="lead">${icon('person',20)}</span>账号</h3>
      <p class="m3-body" id="account-info"></p>
      <div class="m3-row" style="margin-top:18px">
        <button class="m3-btn tonal" onclick="openAdmin()">${icon('launch',16)}网页管理</button>
        <button class="m3-btn outlined" onclick="doLogout()">${icon('logout',16)}退出登录</button>
      </div>
    </div>
    <div class="m3-card"><h3><span class="lead">${icon('key',20)}</span>访问密钥</h3>
      <p class="m3-body" style="margin:0 0 12px">密钥长期有效，可随时复制和撤销，供客户端与脚本使用。</p>
      <div class="m3-field"><label>密钥名称</label><input class="m3-input" id="keyname" placeholder="例如：我的手机"></div>
      <button class="m3-btn" style="width:100%;margin-top:12px" onclick="createKey()">${icon('add',18)}创建密钥</button>
      <div id="keys" style="margin-top:16px"></div>
    </div>
    <div class="m3-card"><h3><span class="lead">${icon('settings',20)}</span>组网配置</h3>
      <p class="m3-body">从账号自动获取网络名称、密钥与中继，生成可直接导入客户端的配置文件。</p>
      <div id="netcfg" style="margin-top:12px"></div>
      <button class="m3-btn" style="width:100%;margin-top:10px" onclick="loadConfig()">${icon('refresh',18)}获取配置</button>
      <button class="m3-btn tonal" style="width:100%;margin-top:8px" onclick="applyConfig()">${icon('check',18)}导入并启用</button>
      <button class="m3-btn outlined" style="width:100%;margin-top:8px" onclick="copyConfig()">${icon('copy',18)}复制配置</button>
      <button class="m3-btn outlined" style="width:100%;margin-top:8px" onclick="downloadConfig()">${icon('download',18)}下载 .toml</button>
    </div>
    <div class="m3-card"><h3><span class="lead">${icon('settings',20)}</span>关于</h3>
      <p class="m3-body">darling-net 1.0.0 · 免费虚拟组网<br>所有连接由本机加密直连，不保存聊天与浏览记录。</p></div>
  </div>
</div>

<nav class="m3-nav-bottom">
  <button class="active" onclick="mTab('devices',this)"><span class="pill">${icon('devices',20)}</span>设备</button>
  <button onclick="mTab('networks',this)"><span class="pill">${icon('network',20)}</span>网络</button>
  <button onclick="mTab('invites',this)"><span class="pill">${icon('invite',20)}</span>邀请</button>
  <button onclick="mTab('me',this)"><span class="pill">${icon('person',20)}</span>账号</button>
</nav>
<div class="m3-toast" id="toast"></div>
<script>
const NATIVE = typeof Native !== 'undefined';
let TOK = NATIVE ? (Native.getToken()||'') : (localStorage.getItem('dn_token')||'');
let vpnOn = false;
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fmt(n){n=Number(n)||0;if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';return (n/1048576).toFixed(2)+' MB'}
function ago(t){if(!t)return '-';const s=Math.floor((Date.now()-t)/1000);if(s<60)return '刚刚';if(s<3600)return s+' 分钟前';return Math.floor(s/3600)+' 小时前'}
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.style.display='flex';setTimeout(()=>t.style.display='none',3000)}
function mTab(name,btn){document.querySelectorAll('.m3-tab').forEach(x=>x.classList.remove('show'));document.getElementById('tab-'+name).classList.add('show');document.querySelectorAll('.m3-nav-bottom button').forEach(x=>x.classList.remove('active'));if(btn)btn.classList.add('active')}
function showAuth(){document.getElementById('auth').classList.add('show');document.getElementById('main').classList.remove('show');document.querySelector('.m3-nav-bottom').style.display='none'}
function showMain(){document.getElementById('auth').classList.remove('show');document.getElementById('main').classList.add('show');document.querySelector('.m3-nav-bottom').style.display='flex'}
async function validToken(t){
  if(!t)return false;
  try{const r=await fetch('/api/me',{headers:{'Authorization':'Bearer '+t}});const d=await r.json();return !!(d.ok&&d.user)}catch(e){return false}
}
if(!TOK){showAuth()}else{validToken(TOK).then(ok=>{if(!ok){TOK='';if(NATIVE)Native.logout();showAuth()}else{showMain();refresh()}})}
function browserLogin(){
  location.href='/login?key=mobile';
}
function saveToken(){
  const v=document.getElementById('tok').value.trim();if(!v)return toast('请输入令牌');
  validToken(v).then(ok=>{
    if(!ok){toast('令牌无效或已过期，请重新获取');return}
    TOK=v;if(NATIVE)Native.saveToken(v,'');else localStorage.setItem('dn_token',v);
    showMain();refresh();
  });
}
function doLogout(){TOK='';if(NATIVE)Native.logout();else{localStorage.removeItem('dn_token');document.cookie='dn_token=;path=/;max-age=0'}showAuth()}
function openAdmin(){location.href='/admin'}
function copyText(s){try{navigator.clipboard.writeText(s);toast('已复制')}catch(e){toast(s)}}
async function createKey(){const name=document.getElementById('keyname').value.trim();const r=await api('/api/keys','POST',{name});
  if(!r.ok)return toast(r.error);document.getElementById('keyname').value='';
  copyText(r.key);toast('密钥已创建并复制');refresh()}
async function revokeKey(id){if(!confirm('撤销该密钥？'))return;const r=await api('/api/keys/'+encodeURIComponent(id),'DELETE');toast(r.ok?'已撤销':r.error);refresh()}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function newNet(){const name=document.getElementById('netname').value.trim();if(!name)return toast('请输入网络名称');
  const r=await api('/api/networks','POST',{name});if(r.ok){document.getElementById('netname').value='';toast('网络已创建')}else toast(r.error);refresh()}
function setVpn(on){vpnOn=on;document.getElementById('sw').classList.toggle('on',on);
  document.getElementById('vpn-state').textContent=on?'已连接 · 虚拟网卡运行中':'未连接';}
function toggleVpn(){
  if(!NATIVE){toast('请在客户端中连接');return}
  if(vpnOn){Native.stopVpn();setVpn(false)}else{Native.requestVpn()}
}
window.onVpnReady=function(){setVpn(true);refresh()};
async function api(path,method='GET',data){
  if(NATIVE)return JSON.parse(Native.api(path,method,data?JSON.stringify(data):''));
  const r=await fetch(path,{method,headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOK},body:data?JSON.stringify(data):undefined});
  return r.json();
}
async function refresh(){
  const d=await api('/api/admin/overview');
  if(!d.ok){if(d.error&&d.error.includes('登录'))showAuth();return}
  document.getElementById('s-online').textContent=d.online_count;
  document.getElementById('devices').innerHTML=(d.devices||[]).length?(d.devices||[]).map(x=>
    '<div class="m3-row" style="padding:12px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)">'+
    '<span class="m3-dot '+(x.online?'on':'off')+'"></span><div style="flex:1"><b>'+esc(x.node_name)+'</b>'+
    '<div class="m3-body" style="font-size:12px">↓'+fmt(x.rx_bytes)+' ↑'+fmt(x.tx_bytes)+' · '+ago(x.last_seen)+'</div></div>'+
    (x.virtual_ip?'<span class="m3-chip">'+esc(x.virtual_ip)+'</span>':'')+'</div>').join(''):'<div class="m3-empty">暂无设备</div>';
  const ns=await api('/api/networks');
  if(ns.ok){
    document.getElementById('s-nets').textContent=ns.networks.length;
    document.getElementById('nets').innerHTML=ns.networks.length?ns.networks.map(n=>
      '<div style="padding:14px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)"><b>'+esc(n.name)+'</b>'+
      '<div class="mono" style="color:var(--md-sys-color-on-surface-variant);margin-top:4px">'+esc(n.id)+'</div></div>').join(''):'<div class="m3-empty">暂无网络</div>';
    const sel=document.getElementById('invnet');sel.innerHTML=ns.networks.map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');
  }
  const me=await api('/api/me');if(me.ok)document.getElementById('account-info').textContent=me.user.email;
  const ks=await api('/api/keys');
  if(ks.ok)document.getElementById('keys').innerHTML=(ks.keys||[]).length
    ? ks.keys.map(k=>'<div class="m3-row" style="padding:10px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)"><div style="flex:1;min-width:0"><b>'+esc(k.name)+'</b><div class="m3-code" style="margin:4px 0;font-size:11px;word-break:break-all">'+esc(k.secret||k.prefix+'••••')+'</div></div><div style="display:flex;gap:6px"><button class="m3-btn outlined sm" onclick="copyText('+JSON.stringify(k.secret||'')+')">复制</button><button class="m3-btn text sm" onclick="revokeKey('+esc(k.id)+')">撤销</button></div></div>').join('')
    : '<div class="m3-empty">暂无密钥</div>';
  const iv=await api('/api/invites/list');
  if(iv.ok)document.getElementById('invites').innerHTML=(iv.invites||[]).map(i=>
    '<div class="m3-row" style="padding:10px 0;border-bottom:1px solid var(--md-sys-color-outline-variant)"><span class="mono" style="flex:1">'+esc(i.code)+'</span>'+
    '<button class="m3-btn outlined sm" onclick="copyInv('+location.origin+'/invite/'+i.code+')">复制</button></div>').join('');
}
function copyInv(u){
  try{navigator.clipboard.writeText(u)}catch(e){}
  if(NATIVE){Native.saveInvite(u);Native.toast('邀请链接已复制')}
  toast('邀请链接已复制');
}
async function newInvite(){const nid=document.getElementById('invnet').value;if(!nid)return toast('请先创建网络');
  const r=await api('/api/invites','POST',{network_id:nid});if(r.ok)copyInv(r.invite_url);else toast(r.error);refresh()}
let CACHED_CONFIG='';
async function loadConfig(){
  const nid=document.getElementById('invnet').value;
  const r=await api('/api/config'+(nid?'?network_id='+encodeURIComponent(nid):''));
  if(!r.ok){document.getElementById('netcfg').innerHTML='<div class="m3-empty">'+esc(r.error||'获取失败')+'</div>';return}
  CACHED_CONFIG=r.toml;
  document.getElementById('netcfg').innerHTML='<div class="m3-code" style="font-size:11px;max-height:180px;overflow:auto">'+esc(r.toml)+'</div>'+
    '<div class="m3-body" style="margin-top:8px;font-size:12px">网络：'+esc(r.network_name)+' · 中继：'+(r.peers||[]).length+' 个</div>';
  toast('配置已生成');
}
function copyConfig(){
  if(!CACHED_CONFIG)return toast('请先获取配置');
  try{navigator.clipboard.writeText(CACHED_CONFIG)}catch(e){}
  if(NATIVE){Native.saveInvite(CACHED_CONFIG);Native.toast('配置已复制')}
  toast('配置已复制');
}
function downloadConfig(){
  if(!CACHED_CONFIG)return toast('请先获取配置');
  const blob=new Blob([CACHED_CONFIG],{type:'application/octet-stream'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='darling-net.toml';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  toast('已下载 darling-net.toml');
}
async function applyConfig(){
  if(!CACHED_CONFIG){return toast('请先获取配置')}
  const NATIVE=!!window.Native;
  let cfg=CACHED_CONFIG;
  if(NATIVE){
    try{
      const r=await window.__TAURI_INTERNALS__.invoke('parse_network_config',{input:cfg});
      if(r){cfg=typeof r==='string'?r:JSON.stringify(r)}
    }catch(e){}
    try{
      await window.__TAURI_INTERNALS__.invoke('save_network_config',{networkConfig:cfg});
      toast('配置已导入核心，请在应用内启用网络');
      return;
    }catch(e){}
  }
  copyConfig();
  toast('已复制配置，请导入应用');
}
loadConfig();
setInterval(()=>{if(TOK)refresh()},10000);
</script></body></html>`;
}
