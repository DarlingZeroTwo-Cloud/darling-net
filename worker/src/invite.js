import { icon, M3_CSS } from './theme.js';


export function invitePage(code) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>加入网络 — darling-net</title><style>${M3_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh;
 background:radial-gradient(ellipse at top,var(--md-sys-color-primary-container) 0%,var(--md-sys-color-surface) 55%)}
.inv-card{width:min(460px,92vw)}
.inv-code{background:var(--md-sys-color-surface-container-highest);border:1px solid var(--md-sys-color-outline-variant);
 border-radius:var(--md-sys-shape-corner-sm);padding:14px 16px;margin:18px 0;font-family:ui-monospace,monospace;color:var(--md-sys-color-primary);word-break:break-all}
</style></head><body>
<div class="m3-card elev elevated inv-card">
  <div class="m3-brand" style="margin-bottom:24px"><span class="mark">${icon('logo',20)}</span>darling-net</div>
  <h1 class="m3-title">加入一个网络</h1>
  <p class="m3-body">接受邀请后，你的设备会自动连入该网络，无需填写中转服务器。</p>
  <div class="inv-code" id="code">${String(code).replace(/[<>"]/g, '')}</div>
  <button class="m3-btn" id="go" style="width:100%">${icon('check',18)}接受邀请并加入</button>
  <p class="m3-body" id="msg" style="margin-top:16px;font-size:13px">需先登录或注册账号；完成后将自动兑换邀请。</p>
</div>
<script>
const CODE=${JSON.stringify(code)};
const TOK=localStorage.getItem('dn_token')||(document.cookie.match(/(?:^|;\\s*)dn_token=([^;]+)/)||[])[1];
const msg=document.getElementById('msg'),go=document.getElementById('go');
async function redeem(){
  if(!TOK){location.href='/login?key=web&redirect='+encodeURIComponent('/invite/'+CODE);return}
  go.disabled=true;go.textContent='正在加入…';
  try{
    const r=await fetch('/api/invites/redeem',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOK},body:JSON.stringify({code:CODE})});
    const d=await r.json();
    if(!r.ok||!d.ok){msg.style.color='var(--md-sys-color-error)';msg.textContent=d.error||'加入失败';go.disabled=false;go.textContent='重试';return}
    msg.style.color='var(--md-sys-color-success)';msg.textContent='已加入「'+(d.network_name||'网络')+'」，正在打开管理面板…';
    setTimeout(()=>location.href='/admin',1200);
  }catch(e){msg.style.color='var(--md-sys-color-error)';msg.textContent='网络错误：'+e.message;go.disabled=false;go.textContent='重试'}
}
go.onclick=redeem;if(TOK)redeem();
</script></body></html>`;
}
