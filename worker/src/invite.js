// Invite landing page: /invite/<code>
export function invitePage(code) {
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
