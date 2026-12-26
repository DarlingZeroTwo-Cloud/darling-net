import { icon, M3_CSS } from './theme.js';


export function loginPage(key, deviceName, isWeb) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>登录 — darling-net</title><style>${M3_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh;
 background:radial-gradient(ellipse at top,var(--md-sys-color-primary-container) 0%,var(--md-sys-color-surface) 55%)}
.box{width:min(430px,92vw);padding:32px}
.box h1{margin:0 0 6px;font-size:24px;font-weight:600;display:flex;align-items:center;gap:10px}
.box .err{color:var(--md-sys-color-error);font-size:13px;min-height:20px;margin:4px 0}
.box .switch{text-align:center;margin:18px 0 0;color:var(--md-sys-color-on-surface-variant);font-size:13px}
.box .switch a{font-weight:600;cursor:pointer}
#reg{display:none}
</style></head><body>
<div class="m3-card elev box">
  <div class="m3-brand" style="margin-bottom:24px"><span class="mark">${icon('logo',20)}</span>darling-net</div>
  <h1>${icon('key',22)}登录 / 注册</h1>
  <p class="m3-body" style="margin:0 0 20px">${isWeb ? '登录以管理你的网络与设备' : '授权设备 <b>' + String(deviceName || '新设备').replace(/[<>"]/g, '') + '</b> 加入你的组网'}</p>
  <div id="form">
    <div class="m3-field" style="margin-bottom:12px"><label>邮箱</label><input class="m3-input" id="email" type="email" autocomplete="username" placeholder="you@example.com"></div>
    <div class="m3-field"><label>密码</label><input class="m3-input" id="password" type="password" autocomplete="current-password" placeholder="至少 6 位"></div>
    <div class="err" id="err"></div>
    <button class="m3-btn" style="width:100%" onclick="submit()">${icon('check',18)}登录并授权</button>
    <p class="switch">还没有账号？<a onclick="showRegister()">立即注册</a></p>
  </div>
  <div id="reg">
    <div class="m3-field" style="margin-bottom:12px"><label>邮箱</label><input class="m3-input" id="remail" type="email" placeholder="you@example.com"></div>
    <div class="m3-field" style="margin-bottom:12px"><label>昵称（可选）</label><input class="m3-input" id="rname" placeholder="怎么称呼你"></div>
    <div class="m3-field"><label>密码</label><input class="m3-input" id="rpass" type="password" placeholder="至少 6 位"></div>
    <div class="err" id="rerr"></div>
    <button class="m3-btn" style="width:100%" onclick="register()">${icon('add',18)}注册并授权</button>
    <p class="switch"><a onclick="showLogin()">已有账号，返回登录</a></p>
  </div>
  <div id="done" style="display:none;text-align:center;padding:12px 0">
    <h2 style="margin:0 0 8px">${icon('check',24)}授权成功</h2>
    <p class="m3-body">可以回到终端，设备会自动连接。</p>
    <a class="m3-btn tonal" href="/admin" style="margin-top:12px">打开管理面板</a>
  </div>
</div>
<script>
const KEY = ${JSON.stringify(key)};
const IS_WEB = ${JSON.stringify(isWeb)};
function showRegister(){document.getElementById('form').style.display='none';document.getElementById('reg').style.display='block';document.getElementById('err').textContent='';document.getElementById('rerr').textContent=''}
function showLogin(){document.getElementById('reg').style.display='none';document.getElementById('form').style.display='block';document.getElementById('err').textContent='';document.getElementById('rerr').textContent=''}
async function call(p,b){
  const r=await fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
  return r.json().catch(()=>({ok:false,error:'服务器返回异常 ('+r.status+')'}));
}
async function finish(tok){
  if(!tok){throw new Error('未收到登录凭据')}
  try{localStorage.setItem('dn_token',tok)}catch(e){}
  document.cookie='dn_token='+encodeURIComponent(tok)+';path=/;max-age=2592000;SameSite=Lax';
  const redir=new URLSearchParams(location.search).get('redirect');
  if(redir&&redir.startsWith('/')){location.href=redir;return}
  if(KEY==='mobile'){
    const r=await call('/api/auth/device/approve',{key:'mobile',token:tok});
    if(!r.ok){document.getElementById('err').textContent=r.error||'授权失败';return}
    const em=document.getElementById('email').value.trim()||document.getElementById('remail').value.trim()||'';
    const deep='darlingnet://auth?token='+encodeURIComponent(tok)+'&email='+encodeURIComponent(em);
    document.getElementById('form').style.display='none';document.getElementById('reg').style.display='none';
    if(typeof Native!=='undefined'){location.href=deep;return}
    document.getElementById('done').innerHTML='<h2>授权成功</h2><p class="m3-body">请回到手机客户端，已自动完成登录。</p><a class="m3-btn tonal" href="'+deep+'">打开客户端</a>';
    document.getElementById('done').style.display='block';return;
  }
  if(IS_WEB){location.href='/admin';return}
  const r=await call('/api/auth/device/approve',{key:KEY,token:tok});
  if(r.ok){document.getElementById('form').style.display='none';document.getElementById('reg').style.display='none';document.getElementById('done').style.display='block'}
  else document.getElementById('err').textContent=r.error||'授权失败';
}
async function submit(){
  const e=document.getElementById('err');e.textContent='';
  try{
    const r=await call('/api/auth/login',{email:document.getElementById('email').value.trim(),password:document.getElementById('password').value});
    if(r.ok)await finish(r.token);else e.textContent=r.error||'登录失败';
  }catch(err){e.textContent='网络错误：'+err.message}
}
async function register(){
  const e=document.getElementById('rerr');e.textContent='';
  try{
    const r=await call('/api/auth/register',{email:document.getElementById('remail').value.trim(),display_name:document.getElementById('rname').value.trim(),password:document.getElementById('rpass').value});
    if(r.ok)await finish(r.token);else e.textContent=r.error||'注册失败';
  }catch(err){e.textContent='网络错误：'+err.message}
}
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'){if(document.getElementById('form').style.display!=='none')submit();else if(document.getElementById('reg').style.display!=='none')register()}});
</script></body></html>`;
}
