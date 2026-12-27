// === crypto.js ===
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

// === theme.js ===
// Material 3 design system: tonal palette, shape scale, typography, SVG icons.

const ICONS = {
  logo: '<path d="M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 2.2 6.5 3.6L12 11.4 5.5 7.8 12 4.2ZM5 9.7l6 3.3v6.6l-6-3.3V9.7Zm8 9.9v-6.6l6-3.3v6.6l-6 3.3Z"/>',
  home: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5Z"/>',
  download: '<path d="M5 20h14v-2H5v2ZM19 9h-4V3H9v6H5l7 7 7-7Z"/>',
  devices: '<path d="M4 6h16v10H4V6Zm-2 12h20v2H2v-2Zm6-3h8v1H8v-1Z"/>',
  network: '<path d="M12 2a5 5 0 0 0-5 5c0 .6.1 1.2.3 1.7L4.4 11.6A2 2 0 0 0 3 13.4V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5.6a2 2 0 0 0-1.4-1.8l-2.9-2.9c.2-.5.3-1.1.3-1.7a5 5 0 0 0-5-5Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM6 14h12v5H6v-5Z"/>',
  invite: '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z"/>',
  settings: '<path d="M19.1 13a7.2 7.2 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-1.7-1L14.6 3h-4l-.4 2.9a7.3 7.3 0 0 0-1.7 1l-2.5-1-2 3.5L5.1 11a7.2 7.2 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.8 1.7 1l.4 2.9h4l.4-2.9c.6-.2 1.2-.6 1.7-1l2.5 1 2-3.5L19.1 13ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"/>',
  logout: '<path d="M17 7l-1.4 1.4L18.2 11H8v2h10.2l-2.6 2.6L17 17l5-5-5-5ZM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4V5Z"/>',
  refresh: '<path d="M17.6 6.4A8 8 0 1 0 20 12h-2a6 6 0 1 1-1.8-4.2L13 11h7V4l-2.4 2.4Z"/>',
  add: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z"/>',
  copy: '<path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"/>',
  check: '<path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z"/>',
  close: '<path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4Z"/>',
  arrow: '<path d="M12 4l-1.4 1.4L16.2 11H4v2h12.2l-5.6 5.6L12 20l8-8-8-8Z"/>',
  shield: '<path d="M12 1 3 5v6c0 5.5 3.8 10.7 9 12 5.2-1.3 9-6.5 9-12V5l-9-4Zm0 10.9c-1.5 0-2.5-.9-2.5-2.4V6.8a2.5 2.5 0 0 1 5 0v2.7c0 1.5-1 2.4-2.5 2.4Zm0 6.4c-1.7 0-3.1-.5-4.3-1.3.5-1.9 2.2-3.2 4.3-3.2s3.8 1.3 4.3 3.2c-1.2.8-2.6 1.3-4.3 1.3Z"/>',
  speed: '<path d="M20.4 5.6 18 8a9 9 0 1 0 1 4h2.8c0-2.4-.9-4.7-2.4-6.4ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm1.4-5.4L11 13l-1-1 3-3 1.4 1.6Z"/>',
  chart: '<path d="M4 20h16v2H4v-2Zm2-7h3v5H6v-5Zm5-6h3v11h-3V7Zm5-4h3v15h-3V3Z"/>',
  terminal: '<path d="M2 4h20v16H2V4Zm2 2v12h16V6H4Zm2 2 4 4-4 4-1.4-1.4L6.2 10 4.6 8.4 6 8Zm6 8h6v-2h-6v2Z"/>',
  key: '<path d="M12.6 6a5.5 5.5 0 1 0-4.9 8l-1.5 1.5-2-.4-.4 2.8 2.8-.4 2-2A5.5 5.5 0 0 0 12.6 6Zm1 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>',
  person: '<path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.4 0-8 2.2-8 5v3h16v-3c0-2.8-3.6-5-8-5Z"/>',
  windows: '<path d="M3 5.4 10.4 4.4v7.2H3V5.4Zm8.6-1.1L21 3v8.6h-9.4V4.3ZM3 12.4h7.4v7.2L3 18.6v-6.2Zm8.6 0H21V21l-9.4-1.3v-7.3Z"/>',
  android: '<path d="M6 18a1 1 0 1 0 2 0 1 1 0 0 0-2 0Zm10 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0ZM7.3 9.3 5.8 6.7a.5.5 0 0 0-.9.5l1.6 2.7A8 8 0 0 0 4 17v1h16v-1a8 8 0 0 0-2.5-7.1l1.6-2.7a.5.5 0 0 0-.9-.5l-1.5 2.6A9.7 9.7 0 0 0 12 8.5a9.7 9.7 0 0 0-4.7.8ZM9 15a1 1 0 0 1-1-1v-1a1 1 0 0 1 2 0v1a1 1 0 0 1-1 1Zm6 0a1 1 0 0 1-1-1v-1a1 1 0 0 1 2 0v1a1 1 0 0 1-1 1Z"/>',
  linux: '<path d="M12 2c-3 0-5 2.5-5 6 0 2 .5 3.5 1 4.5-.8 1.2-1.5 2.7-1.5 4.2 0 2.5 2 4.3 5.5 4.3s5.5-1.8 5.5-4.3c0-1.5-.7-3-1.5-4.2.5-1 1-2.5 1-4.5 0-3.5-2-6-5-6Zm-2 6a1.2 1.2 0 1 1 0 2.4A1.2 1.2 0 0 1 10 8Zm4 0a1.2 1.2 0 1 1 0 2.4A1.2 1.2 0 0 1 14 8Z"/>',
  trash: '<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z"/>',
  launch: '<path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7ZM14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7Z"/>',
};

function icon(name, size = 20, cls = '') {
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[name] || ICONS.logo}</svg>`;
}

const M3_CSS = `
:root{
  --md-sys-color-primary:#D0BCFF;
  --md-sys-color-on-primary:#381E72;
  --md-sys-color-primary-container:#4F378B;
  --md-sys-color-on-primary-container:#EADDFF;
  --md-sys-color-secondary:#CCC2DC;
  --md-sys-color-secondary-container:#4A4458;
  --md-sys-color-on-secondary-container:#E8DEF8;
  --md-sys-color-tertiary:#A8D8FF;
  --md-sys-color-tertiary-container:#334E68;
  --md-sys-color-on-tertiary-container:#D1E4FF;
  --md-sys-color-error:#F2B8B5;
  --md-sys-color-error-container:#8C1D18;
  --md-sys-color-on-error-container:#FFDAD6;
  --md-sys-color-success:#B0F3C4;
  --md-sys-color-surface:#141318;
  --md-sys-color-surface-dim:#141318;
  --md-sys-color-surface-container-low:#1D1B20;
  --md-sys-color-surface-container:#211F26;
  --md-sys-color-surface-container-high:#2B2930;
  --md-sys-color-surface-container-highest:#36343B;
  --md-sys-color-on-surface:#E6E0E9;
  --md-sys-color-on-surface-variant:#CAC4D0;
  --md-sys-color-outline:#938F99;
  --md-sys-color-outline-variant:#49454F;
  --md-sys-shape-corner-xs:4px;
  --md-sys-shape-corner-sm:8px;
  --md-sys-shape-corner-md:12px;
  --md-sys-shape-corner-lg:16px;
  --md-sys-shape-corner-xl:28px;
  --md-sys-shape-corner-full:9999px;
  --md-sys-typescale-font:Roboto,"Google Sans","Noto Sans SC",system-ui,-apple-system,sans-serif;
  --md-sys-elevation-1:0 1px 2px rgba(0,0,0,.3),0 1px 3px 1px rgba(0,0,0,.15);
  --md-sys-elevation-2:0 1px 2px rgba(0,0,0,.3),0 2px 6px 2px rgba(0,0,0,.15);
  --md-sys-elevation-3:0 4px 8px 3px rgba(0,0,0,.3),0 1px 3px rgba(0,0,0,.15);
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;min-height:100%}
body{background:var(--md-sys-color-surface);color:var(--md-sys-color-on-surface);
  font-family:var(--md-sys-typescale-font);font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased}
a{color:var(--md-sys-color-primary);text-decoration:none}
a:hover{text-decoration:underline}
.ico{flex-shrink:0;vertical-align:middle}
button,input,select{font-family:inherit}
.wrap{max-width:1200px;margin:0 auto;padding:0 24px}

/* Top app bar */
.m3-bar{position:sticky;top:0;z-index:20;height:64px;display:flex;align-items:center;
  background:var(--md-sys-color-surface-container-low);border-bottom:1px solid var(--md-sys-color-outline-variant)}
.m3-bar .wrap{display:flex;align-items:center;gap:16px;height:100%}
.m3-brand{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:600;letter-spacing:.2px;color:var(--md-sys-color-on-surface)}
.m3-brand .mark{width:32px;height:32px;border-radius:var(--md-sys-shape-corner-md);
  background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container);
  display:grid;place-items:center}
.m3-nav{display:flex;align-items:center;gap:4px;margin-left:auto}
.m3-nav a,.m3-nav button{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;
  border-radius:var(--md-sys-shape-corner-full);border:0;background:transparent;color:var(--md-sys-color-on-surface-variant);
  font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap}
.m3-nav a:hover,.m3-nav button:hover{background:var(--md-sys-color-surface-container-high);text-decoration:none;color:var(--md-sys-color-on-surface)}
.m3-nav a.active,.m3-nav button.active{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container)}

/* Buttons: M3 filled / tonal / outlined / text */
.m3-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 24px;
  border-radius:var(--md-sys-shape-corner-full);border:1px solid transparent;cursor:pointer;
  font-size:14px;font-weight:600;letter-spacing:.1px;background:var(--md-sys-color-primary);color:var(--md-sys-color-on-primary);
  box-shadow:var(--md-sys-elevation-1);transition:background .15s,box-shadow .15s}
.m3-btn:hover{background:var(--md-sys-color-on-primary-container);box-shadow:var(--md-sys-elevation-2);text-decoration:none}
.m3-btn.tonal{background:var(--md-sys-color-secondary-container);color:var(--md-sys-color-on-secondary-container);box-shadow:none}
.m3-btn.tonal:hover{background:var(--md-sys-color-surface-container-highest)}
.m3-btn.outlined{background:transparent;color:var(--md-sys-color-primary);border-color:var(--md-sys-color-outline);box-shadow:none}
.m3-btn.outlined:hover{background:rgba(208,188,255,.08);border-color:var(--md-sys-color-primary)}
.m3-btn.text{background:transparent;color:var(--md-sys-color-primary);box-shadow:none;padding:0 12px}
.m3-btn.sm{height:32px;padding:0 14px;font-size:13px}
.m3-btn:disabled{opacity:.4;cursor:not-allowed}

/* Cards & surfaces */
.m3-card{background:var(--md-sys-color-surface-container-low);border:1px solid var(--md-sys-color-outline-variant);
  border-radius:var(--md-sys-shape-corner-xl);padding:24px;box-shadow:var(--md-sys-elevation-1)}
.m3-card.elevated{background:var(--md-sys-color-surface-container);box-shadow:var(--md-sys-elevation-2)}
.m3-card h3{margin:0 0 10px;font-size:18px;font-weight:600;letter-spacing:.1px;display:flex;align-items:center;gap:10px}
.m3-card h3 .lead{width:36px;height:36px;border-radius:var(--md-sys-shape-corner-md);
  background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);display:grid;place-items:center}
.m3-card p{margin:0;color:var(--md-sys-color-on-surface-variant)}
.m3-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}

/* Chips */
.m3-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:var(--md-sys-shape-corner-sm);
  background:var(--md-sys-color-tertiary-container);color:var(--md-sys-color-on-tertiary-container);
  font-size:12px;font-weight:600;letter-spacing:.3px}
.m3-chip.outlined{background:transparent;border:1px solid var(--md-sys-color-outline);color:var(--md-sys-color-on-surface-variant)}
.m3-chip.success{background:rgba(176,243,196,.14);color:var(--md-sys-color-success)}
.m3-chip.error{background:var(--md-sys-color-error-container);color:var(--md-sys-color-on-error-container)}

/* Fields */
.m3-field{display:flex;flex-direction:column;gap:6px}
.m3-field label{font-size:12px;color:var(--md-sys-color-on-surface-variant);font-weight:500}
.m3-input,.m3-select{width:100%;height:48px;padding:0 16px;border-radius:var(--md-sys-shape-corner-sm);
  background:var(--md-sys-color-surface-container-highest);border:1px solid var(--md-sys-color-outline-variant);
  color:var(--md-sys-color-on-surface);outline:none;font-size:14px}
.m3-input:focus,.m3-select:focus{border:2px solid var(--md-sys-color-primary)}
.m3-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}

/* Typography scale */
.m3-display{font-size:clamp(38px,5vw,58px);font-weight:600;line-height:1.12;letter-spacing:-1px;margin:0 0 16px}
.m3-display em{font-style:normal;color:var(--md-sys-color-primary)}
.m3-headline{font-size:28px;font-weight:600;letter-spacing:-.3px;margin:0 0 8px}
.m3-title{font-size:20px;font-weight:600;margin:0 0 12px}
.m3-body{color:var(--md-sys-color-on-surface-variant);font-size:15px;line-height:1.65}
.m3-label{font-size:12px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:var(--md-sys-color-on-surface-variant)}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
pre.m3-code{background:var(--md-sys-color-surface-container-low);border:1px solid var(--md-sys-color-outline-variant);
  border-radius:var(--md-sys-shape-corner-lg);padding:16px 18px;overflow-x:auto;margin:0;color:var(--md-sys-color-tertiary)}
pre.m3-code code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;color:inherit}

/* Tables */
.m3-table{width:100%;border-collapse:collapse}
.m3-table th{text-align:left;padding:12px 14px;font-size:12px;font-weight:600;letter-spacing:.5px;
  text-transform:uppercase;color:var(--md-sys-color-on-surface-variant);border-bottom:1px solid var(--md-sys-color-outline-variant)}
.m3-table td{padding:14px;border-bottom:1px solid rgba(73,69,79,.45);vertical-align:middle}
.m3-table tr:last-child td{border-bottom:0}
.m3-table tbody tr:hover{background:rgba(208,188,255,.04)}
.m3-empty{text-align:center;padding:48px 24px;color:var(--md-sys-color-on-surface-variant)}

/* Status dot */
.m3-dot{width:8px;height:8px;border-radius:50%;display:inline-block;margin-right:8px}
.m3-dot.on{background:var(--md-sys-color-success);box-shadow:0 0 0 3px rgba(176,243,196,.14)}
.m3-dot.off{background:var(--md-sys-color-outline)}

/* Metrics */
.m3-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;margin-bottom:24px}
.m3-metric{background:var(--md-sys-color-surface-container-low);border:1px solid var(--md-sys-color-outline-variant);
  border-radius:var(--md-sys-shape-corner-lg);padding:20px 22px;display:flex;align-items:center;gap:16px}
.m3-metric .ic{width:44px;height:44px;border-radius:var(--md-sys-shape-corner-md);display:grid;place-items:center;
  background:var(--md-sys-color-primary-container);color:var(--md-sys-color-on-primary-container)}
.m3-metric .k{font-size:12px;color:var(--md-sys-color-on-surface-variant)}
.m3-metric .v{font-size:26px;font-weight:600;line-height:1.2}
.m3-metric .v small{font-size:12px;font-weight:400;color:var(--md-sys-color-on-surface-variant)}

/* Sections & footer */
.m3-section{padding:56px 0;border-top:1px solid var(--md-sys-color-outline-variant)}
.m3-footer{border-top:1px solid var(--md-sys-color-outline-variant);padding:32px 0;
  color:var(--md-sys-color-on-surface-variant);font-size:13px;text-align:center}
.m3-tab{display:none}.m3-tab.show{display:block}
.m3-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:10px;
  background:var(--md-sys-color-surface-container-high);color:var(--md-sys-color-on-surface);
  border:1px solid var(--md-sys-color-outline-variant);border-radius:var(--md-sys-shape-corner-sm);
  padding:14px 20px;box-shadow:var(--md-sys-elevation-3);z-index:100;max-width:90vw}
.m3-peer{margin-top:8px;background:var(--md-sys-color-surface-container-highest);
  border-radius:var(--md-sys-shape-corner-sm);padding:8px 12px;font-size:12px;color:var(--md-sys-color-on-surface-variant)}
.m3-peer b{color:var(--md-sys-color-on-surface)}
.m3-hero{padding:72px 0 56px}
.m3-hero-actions{display:flex;gap:12px;margin-top:28px;flex-wrap:wrap}
@media(max-width:720px){.m3-nav a span,.m3-nav button span{display:none}.m3-nav a,.m3-nav button{padding:0 12px}}
`;

// === admin.js ===
// Material 3 admin console
function adminPage() {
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

// === invite.js ===
function invitePage(code) {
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

// === login.js ===
function loginPage(key, deviceName, isWeb) {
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
    const em=document.getElementById('email').value.trim()||document.getElementById('remail').value.trim()||'';
    const deep='darlingnet://auth?token='+encodeURIComponent(tok)+'&email='+encodeURIComponent(em);
    document.getElementById('form').style.display='none';document.getElementById('reg').style.display='none';
    document.getElementById('done').innerHTML='<h2>授权成功</h2><p class="m3-body">请回到手机客户端，已自动完成登录。</p><a class="m3-btn tonal" href="'+deep+'">打开客户端</a>';
    document.getElementById('done').style.display='block';
    location.href=deep;
    return;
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
    if(r.ok)await finish(r.token);
    else{
      e.textContent=(r.error||'登录失败')+' · 若尚未注册，请点下方「立即注册」';
      document.getElementById('err').style.cursor='pointer';
      document.getElementById('err').onclick=showRegister;
    }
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

// === mobile.js ===
// Mobile client UI (Material 3), embedded in the Android app WebView.
function mobilePage() {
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

// === site.js ===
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

function homePage() {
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

function downloadsPage() {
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

// === static.js ===
const INSTALL_SH = "#!/usr/bin/env bash\n# darling-net Linux 一键安装\nset -e\nSITE='https://net.darling02.de5.net'\nGH='https://gh.darling02.de5.net'\nREPO='DarlingZeroTwo-Cloud/darling-net'\nDIR=\"$HOME/opt/darling-net\"\nBIN=\"$HOME/.local/bin\"\nmkdir -p \"$DIR/daemon\" \"$BIN\" && cd \"$DIR\"\n\necho \"==> 下载程序文件\"\ncurl -fSL --retry 3 -o \"$DIR/darling_net_ctl.py\" \"$SITE/raw/darling_net_ctl.py\"\ncurl -fSL --retry 3 -o \"$DIR/darling-net\" \"$SITE/raw/darling-net\"\ncurl -fSL --retry 3 -o \"$DIR/daemon/daemon.py\" \"$SITE/raw/daemon/daemon.py\"\ncurl -fSL --retry 3 -o \"$DIR/daemon/darling-net.service\" \"$SITE/raw/daemon/darling-net.service\"\nchmod +x \"$DIR/darling-net\"\n\necho \"==> 下载核心引擎\"\ncurl -fSL --retry 3 -o \"$DIR/core.zip\" \"$GH/$REPO/releases/download/v1.0.0/engine-linux-x86_64.zip\" || true\nif [ -f \"$DIR/core.zip\" ] && unzip -tqq \"$DIR/core.zip\"; then\n  unzip -oq \"$DIR/core.zip\" -d \"$DIR\"\nelse\n  echo \"    核心引擎下载失败，首次登录时会自动重试\"\nfi\n\necho \"==> 安装命令到 $BIN\"\nln -sf \"$DIR/darling-net\" \"$BIN/darling-net\"\ncase \":$PATH:\" in *\":$BIN:\"*) ;; *) echo 'export PATH=\"$HOME/.local/bin:$PATH\"' >> \"$HOME/.bashrc\" ;; esac\n\necho \"==> 安装开机自启服务\"\nmkdir -p \"$HOME/.config/systemd/user\"\nsed \"s|/home/darling/opt/darling-net|$DIR|g\" \"$DIR/daemon/darling-net.service\" > \"$HOME/.config/systemd/user/darling-net.service\"\nsystemctl --user daemon-reload\nsystemctl --user enable --now darling-net.service || true\n\necho \"==> 完成。运行: darling-net login\"\necho \"    如果当前终端提示找不到命令，执行: source ~/.bashrc\"\n";
const INSTALL_ANDROID_SH = "#!/usr/bin/env bash\n# darling-net Android (Termux) 一键安装\nset -e\nSITE='https://net.darling02.de5.net'\nDIR=\"$HOME/opt/darling-net\"\nBIN=\"$PREFIX/bin\"\nmkdir -p \"$DIR\" \"$BIN\" && cd \"$DIR\"\n\necho \"==> 下载程序文件\"\ncurl -fSL --retry 3 -o \"$DIR/darling_net_ctl.py\" \"$SITE/raw/darling_net_ctl.py\"\ncurl -fSL --retry 3 -o \"$DIR/darling-net\" \"$SITE/raw/darling-net\"\nchmod +x \"$DIR/darling-net\"\nln -sf \"$DIR/darling-net\" \"$BIN/darling-net\"\n\necho \"==> 下载核心引擎\"\ncurl -fSL --retry 3 -o \"$DIR/core.zip\" \"$SITE/raw/engine-android-aarch64.zip\" || true\nif [ -f \"$DIR/core.zip\" ] && unzip -tqq \"$DIR/core.zip\"; then\n  unzip -oq \"$DIR/core.zip\" -d \"$DIR\"\nelse\n  echo \"    核心引擎下载失败，首次登录时会自动重试\"\nfi\n\necho \"==> 完成。运行: darling-net login （需虚拟网卡权限）\"\n";
const INSTALL_PS1 = "# darling-net Windows 一键安装（管理员 PowerShell）\n$ErrorActionPreference = 'Stop'\n$SITE = 'https://net.darling02.de5.net'\n$RAW = \"$SITE/raw\"\n$REPO = 'DarlingZeroTwo-Cloud/darling-net'\n$GH = 'https://gh.darling02.de5.net'\n$DIR = \"$env:USERPROFILE\\opt\\darling-net\"\n$env:DARLING_NET_CONFIG = \"$env:USERPROFILE\\.config\\darling-net\"\n$PORTAL = $SITE\n\nif (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {\n  Write-Host \"请用管理员身份运行 PowerShell\" -ForegroundColor Red; exit 1\n}\nNew-Item -ItemType Directory -Force -Path \"$DIR\\daemon\" | Out-Null\nSet-Location $DIR\n\nWrite-Host \"==> 下载程序文件\"\nInvoke-WebRequest -Uri \"$RAW/darling_net_ctl.py\" -OutFile \"$DIR\\darling_net_ctl.py\" -UseBasicParsing\nInvoke-WebRequest -Uri \"$RAW/daemon/daemon.py\" -OutFile \"$DIR\\daemon\\daemon.py\" -UseBasicParsing\n\nWrite-Host \"==> 下载核心引擎\"\n$zip = \"$DIR\\core.zip\"\ntry { Invoke-WebRequest -Uri \"$GH/$REPO/releases/download/v1.0.0/engine-windows-x86_64.zip\" -OutFile $zip -UseBasicParsing } catch {\n  try { Invoke-WebRequest -Uri \"$GH/$REPO/releases/latest/download/engine-windows-x86_64.zip\" -OutFile $zip -UseBasicParsing } catch {}\n}\nif (Test-Path $zip) { Expand-Archive -Path $zip -DestinationPath $DIR -Force }\n\n$py = Get-Command python -ErrorAction SilentlyContinue\nif (-not $py) { Write-Host \"请先安装 Python 3.10+\" -ForegroundColor Red; exit 1 }\n\nWrite-Host \"==> 创建开机自启任务\"\n$action = New-ScheduledTaskAction -Execute 'python.exe' -Argument \"`\"$DIR\\daemon\\daemon.py`\"\" -WorkingDirectory $DIR\n$trigger = New-ScheduledTaskTrigger -AtStartup\n$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)\nif (-not [Environment]::GetEnvironmentVariable('DARLING_PORTAL','Machine')) {\n  [Environment]::SetEnvironmentVariable('DARLING_PORTAL',$PORTAL,'Machine')\n}\n$userPath = [Environment]::GetEnvironmentVariable('Path','User')\nif ($userPath -notlike \"*$DIR*\") {\n  [Environment]::SetEnvironmentVariable('Path',\"$userPath;$DIR\",'User')\n}\n$env:Path = \"$DIR;$env:Path\"\n@\"\n@echo off\npython \"%~dp0darling_net_ctl.py\" %*\n\"@ | Set-Content -Path \"$DIR\\darling-net.cmd\" -Encoding ASCII\nUnregister-ScheduledTask -TaskName 'darling-net' -Confirm:$false -ErrorAction SilentlyContinue\nRegister-ScheduledTask -TaskName 'darling-net' -Action $action -Trigger $trigger -Settings $settings -User \"$env:USERNAME\" -RunLevel Highest | Out-Null\nStart-ScheduledTask -TaskName 'darling-net'\nWrite-Host \"==> 完成。运行: darling-net login\" -ForegroundColor Green\nWrite-Host \"    管理面板: $PORTAL/admin\"\n";

// === files.js ===
const FILES = {
  'darling_net_ctl.py': "#!/usr/bin/env python3\n\"\"\"darling-net CLI — Tailscale-equivalent commands.\n\n  darling-net login          -> prints browser auth URL, opens browser; if already\n                                logged in, tells you and offers `add` for another account\n  darling-net add            -> add/switch another account (browser auth)\n  darling-net logout         -> log out current profile\n  darling-net switch         -> switch between saved accounts\n  darling-net status         -> connection status, virtual IP, peers\n  darling-net up / down      -> start / stop the headless daemon\n  darling-net admin          -> print admin console URL\n\"\"\"\nimport json\nimport os\nimport subprocess\nimport sys\nimport time\nimport urllib.parse\nimport urllib.request\nimport webbrowser\nfrom pathlib import Path\n\nWIN = os.name == \"nt\"\nCORE = Path(__file__).resolve().parent / (\"easytier-core.exe\" if WIN else \"easytier-core\")\n\nPORTAL = os.environ.get(\"DARLING_PORTAL\", \"https://net.darling02.de5.net\")\nBASE = Path(os.environ.get(\"DARLING_NET_CONFIG\") or (Path.home() / \".config\" / \"darling-net\"))\nPROFILES = BASE / \"profiles\"\nACTIVE = BASE / \"active\"\nCLI = Path(__file__).resolve().parent / (\"easytier-cli.exe\" if WIN else \"easytier-cli\")\nTASK = \"darling-net\"\n\ndef _svc(action):\n    \"\"\"Cross-platform headless daemon control.\"\"\"\n    if sys.platform != \"win32\":\n        subprocess.run([\"systemctl\", \"--user\", action, \"darling-net.service\"], check=False)\n        return\n    if action == \"restart\":\n        subprocess.run([\"schtasks.exe\", \"/End\", \"/TN\", TASK, \"/F\"], capture_output=True)\n        time.sleep(0.5)\n        subprocess.run([\"schtasks.exe\", \"/Run\", \"/TN\", TASK], capture_output=True)\n    elif action in (\"start\", \"stop\"):\n        subprocess.run([\"schtasks.exe\", \"/End\" if action == \"stop\" else \"/Run\", \"/TN\", TASK, \"/F\"], capture_output=True)\n\n\n\ndef _api(path, method=\"GET\", data=None, token=None):\n    raw = json.dumps(data).encode() if data is not None else None\n    headers = {\"Content-Type\": \"application/json\", \"User-Agent\": \"darling-net-cli/2.0\"}\n    if token:\n        headers[\"Authorization\"] = \"Bearer \" + token\n    req = urllib.request.Request(PORTAL + path, data=raw, headers=headers, method=method)\n    try:\n        with urllib.request.urlopen(req, timeout=15) as r:\n            return json.loads(r.read().decode())\n    except Exception as e:\n        return {\"ok\": False, \"error\": str(e)}\n\n\ndef _profiles() -> dict:\n    try:\n        return json.loads((PROFILES / \"index.json\").read_text())\n    except Exception:\n        return {}\n\n\ndef _save_profiles(p: dict) -> None:\n    PROFILES.mkdir(parents=True, exist_ok=True)\n    (PROFILES / \"index.json\").write_text(json.dumps(p, ensure_ascii=False, indent=2))\n\n\ndef _active() -> str:\n    try:\n        return ACTIVE.read_text().strip()\n    except Exception:\n        return \"\"\n\n\ndef _set_active(name: str) -> None:\n    ACTIVE.write_text(name)\n\n\ndef _profile_file(name: str) -> Path:\n    return PROFILES / (name + \".json\")\n\n\ndef _load_profile(name: str) -> dict:\n    try:\n        return json.loads(_profile_file(name).read_text())\n    except Exception:\n        return {}\n\n\ndef _save_profile(name: str, d: dict) -> None:\n    PROFILES.mkdir(parents=True, exist_ok=True)\n    _profile_file(name).write_text(json.dumps(d, ensure_ascii=False, indent=2))\n\n\ndef _sync_daemon() -> None:\n    \"\"\"Write the active profile to the daemon's state.json and restart it.\"\"\"\n    name = _active()\n    p = _load_profile(name)\n    state = dict(p)\n    state[\"profile\"] = name\n    state_path = BASE / \"state.json\"\n    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2))\n    _svc(\"restart\")\n\n\ndef _device_auth(label: str) -> None:\n    r = _api(\"/api/auth/device/start\", \"POST\", {\"device_name\": label})\n    if not r.get(\"ok\"):\n        print(\"无法发起登录:\", r.get(\"error\"))\n        sys.exit(1)\n    key = r[\"key\"]\n    url = r.get(\"login_url\") or (PORTAL + \"/login?key=\" + urllib.parse.quote(key))\n    print(\"\\n请在浏览器中打开以下链接登录并授权：\")\n    print(\"  \" + url + \"\\n\")\n    try:\n        webbrowser.open(url)\n    except Exception:\n        pass\n    print(\"等待浏览器授权...\", flush=True)\n    for _ in range(120):\n        time.sleep(2)\n        s = _api(\"/api/auth/device/poll?key=\" + urllib.parse.quote(key))\n        if s.get(\"status\") == \"done\" and s.get(\"token\"):\n            u = s.get(\"user\") or {}\n            email = u.get(\"email\") or \"account\"\n            name = email.split(\"@\")[0]\n            p = _load_profile(name)\n            p.update({\"token\": s[\"token\"], \"email\": email, \"user_id\": u.get(\"id\")})\n            _save_profile(name, p)\n            idx = _profiles()\n            idx[name] = email\n            _save_profiles(idx)\n            _set_active(name)\n            _sync_daemon()\n            print(f\"✅ 已登录 {email}（配置 {name}），守护进程已自动连接\")\n            return\n        if s.get(\"status\") == \"expired\":\n            print(\"链接已过期，请重新运行\")\n            sys.exit(1)\n    print(\"超时，请重试\")\n    sys.exit(1)\n\n\ndef cmd_login() -> None:\n    name = _active()\n    if name and _load_profile(name).get(\"token\"):\n        print(f\"已登录账号：{_load_profile(name).get('email')}（配置 {name}）\")\n        print(\"如需添加/切换账号，请运行：darling-net add\")\n        return\n    _device_auth(\"darling-pc\")\n\n\ndef cmd_add() -> None:\n    print(\"添加新账号（不会移除已有账号）\")\n    _device_auth(\"darling-pc\")\n\n\ndef cmd_switch() -> None:\n    idx = _profiles()\n    if not idx:\n        print(\"没有已保存的账号，请先运行 darling-net login\")\n        return\n    print(\"已保存的账号：\")\n    for i, (name, email) in enumerate(idx.items(), 1):\n        mark = \" ← 当前\" if name == _active() else \"\"\n        print(f\"  {i}. {name} ({email}){mark}\")\n    if len(sys.argv) > 2:\n        choice = sys.argv[2]\n        target = choice if choice in idx else (list(idx)[int(choice) - 1] if choice.isdigit() and 1 <= int(choice) <= len(idx) else None)\n        if not target:\n            print(\"无效选择\")\n            return\n        _set_active(target)\n        _sync_daemon()\n        print(f\"✅ 已切换到 {idx[target]}\")\n        return\n    print(\"用法：darling-net switch <编号或配置名>\")\n\n\ndef cmd_logout() -> None:\n    name = _active()\n    if not name:\n        print(\"未登录\")\n        return\n    p = _load_profile(name)\n    if p.get(\"token\"):\n        _api(\"/api/auth/logout\", \"POST\", {}, token=p[\"token\"])\n    p.pop(\"token\", None)\n    _save_profile(name, p)\n    idx = _profiles()\n    idx.pop(name, None)\n    _save_profiles(idx)\n    others = list(idx)\n    if others:\n        _set_active(others[0])\n        _sync_daemon()\n        print(f\"已退出 {name}，切换到 {idx[others[0]]}\")\n    else:\n        ACTIVE.unlink(missing_ok=True)\n        _svc(\"stop\")\n        print(\"已退出并停止守护进程\")\n\n\ndef cmd_status() -> None:\n    name = _active()\n    p = _load_profile(name)\n    print(f\"账号: {p.get('email') or '未登录'}  (配置 {name or '-'})\")\n    st = _api(\"/api/status\", token=p.get(\"token\"))\n    if st.get(\"ok\"):\n        print(f\"服务端: 在线设备 {st.get('online_count')}，网络 {st.get('network_count')}\")\n    if CLI.exists():\n        subprocess.run([str(CLI), \"-p\", \"127.0.0.1:15888\", \"node\"], check=False)\n        subprocess.run([str(CLI), \"-p\", \"127.0.0.1:15888\", \"peer\"], check=False)\n    elif WIN:\n        print(\"节点状态请查看管理面板: \" + PORTAL + \"/admin\")\n\n\ndef cmd_up() -> None:\n    _svc(\"start\")\n    print(\"守护进程已启动（开机自启已开启）\")\n\n\ndef cmd_down() -> None:\n    _svc(\"stop\")\n    print(\"守护进程已停止\")\n\n\ndef cmd_accounts() -> None:\n    idx = _profiles()\n    active = _active()\n    if not idx:\n        print(\"暂无已保存账号，运行 darling-net login 添加\")\n        return\n    for name, email in idx.items():\n        mark = \"*\" if name == active else \" \"\n        print(f\" {mark} {name:16s} {email}\")\n\n\ndef cmd_accounts() -> None:\n    idx = _profiles()\n    active = _active()\n    if not idx:\n        print(\"还没有已保存的账号，运行 darling-net login\")\n        return\n    for name, email in idx.items():\n        mark = \"*\" if name == active else \" \"\n        print(f\"{mark} {name:16s} {email}\")\n\n\ndef cmd_list() -> None:\n    \"\"\"Tailscale `tailscale list`: show all devices in the network.\"\"\"\n    st = _load_profile(_active())\n    if not st:\n        print(\"未登录，运行 darling-net login\")\n        return\n    try:\n        d = _api(\"/api/admin/overview\", token=st.get(\"token\"))\n    except Exception as e:\n        print(\"获取设备列表失败:\", e)\n        return\n    if not d.get(\"ok\"):\n        print(\"获取设备列表失败:\", d.get(\"error\"))\n        return\n    print(f\"在线设备 {d['online_count']} 台  ↓{d['total_rx']}B  ↑{d['total_tx']}B\")\n    print(f\"{'机器名':<22}{'虚拟IP':<20}{'状态':<8}{'接收':<12}{'发送':<12}\")\n    for x in d.get(\"devices\", []):\n        print(f\"{x.get('node_name') or '-':<22}{x.get('virtual_ip') or '-':<20}\"\n              f\"{'在线' if x.get('online') else '离线':<8}{x.get('rx_bytes',0):<12}{x.get('tx_bytes',0):<12}\")\n\n\ndef cmd_web() -> None:\n    \"\"\"Tailscale `tailscale web`: open the admin console.\"\"\"\n    cmd_admin()\n\n\ndef cmd_ip() -> None:\n    \"\"\"Tailscale `tailscale ip`: print virtual IP address.\"\"\"\n    cmd_status()\n\n\ndef cmd_admin() -> None:\n    url = PORTAL + \"/admin\"\n    print(url)\n    try:\n        webbrowser.open(url)\n    except Exception:\n        pass\n\n\ndef main() -> None:\n    cmd = sys.argv[1] if len(sys.argv) > 1 else \"status\"\n    cmds = {\n        \"login\": cmd_login,\n        \"add\": cmd_add,\n        \"switch\": cmd_switch,\n        \"logout\": cmd_logout,\n        \"status\": cmd_status,\n        \"up\": cmd_up,\n        \"down\": cmd_down,\n        \"admin\": cmd_admin,\n        \"accounts\": cmd_accounts,\n        \"list\": cmd_list,\n        \"web\": cmd_web,\n        \"ip\": cmd_ip,\n    }\n    if cmd in cmds:\n        cmds[cmd]()\n    else:\n        print(__doc__)\n\n\nif __name__ == \"__main__\":\n    main()\n",
  'darling-net': "#!/usr/bin/env bash\n# darling-net Tailscale-equivalent headless client\nset -e\nexec /usr/bin/python3 \"$(dirname \"$(readlink -f \"$0\")\")/darling_net_ctl.py\" \"$@\"\n",
  'daemon/daemon.py': "#!/usr/bin/env python3\n\"\"\"darling-net headless daemon — Tailscale-style auto-connect.\n\nNo TUI. Runs as a user systemd service: logs in (or uses saved token),\nfetches network config from the control plane, starts EasyTier with the\nserver-issued network name/secret/relays, and renews heartbeat every 60s.\n\"\"\"\nimport json\nimport os\nimport platform\nimport signal\nimport subprocess\nimport sys\nimport time\nimport urllib.error\nimport urllib.request\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nWIN = os.name == \"nt\"\nCORE = ROOT / (\"easytier-core.exe\" if WIN else \"easytier-core\")\nCFG_DIR = Path(os.environ.get(\"DARLING_NET_CONFIG\") or (Path.home() / \".config\" / \"darling-net\"))\nSTATE = CFG_DIR / \"state.json\"\nLOG = Path(os.environ.get(\"DARLING_NET_CACHE\") or (Path.home() / \".cache\" / \"darling-net\")) / \"daemon.log\"\nDEFAULT_PORTAL = \"https://net.darling02.de5.net\"\n\n_running = True\n\n\ndef _stop(_sig, _frame):\n    global _running\n    _running = False\n\n\nsignal.signal(signal.SIGTERM, _stop)\nsignal.signal(signal.SIGINT, _stop)\n\n\ndef log(msg: str) -> None:\n    LOG.parent.mkdir(parents=True, exist_ok=True)\n    line = f\"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}\"\n    print(line, flush=True)\n    with LOG.open(\"a\", encoding=\"utf-8\") as f:\n        f.write(line + \"\\n\")\n\n\ndef api(portal: str, path: str, method: str = \"GET\", data: dict | None = None, token: str | None = None):\n    url = portal.rstrip(\"/\") + path\n    raw = json.dumps(data).encode() if data is not None else None\n    headers = {\"Content-Type\": \"application/json\", \"User-Agent\": \"darling-net-daemon/1.0 (+https://net.darling02.de5.net)\"}\n    if token:\n        headers[\"Authorization\"] = \"Bearer \" + token\n    req = urllib.request.Request(url, data=raw, headers=headers, method=method)\n    try:\n        with urllib.request.urlopen(req, timeout=15) as r:\n            return json.loads(r.read().decode())\n    except urllib.error.HTTPError as e:\n        return {\"ok\": False, \"error\": e.read().decode()[:300], \"status\": e.code}\n    except Exception as e:\n        return {\"ok\": False, \"error\": str(e)}\n\n\ndef load_state() -> dict:\n    try:\n        return json.loads(STATE.read_text(encoding=\"utf-8\"))\n    except Exception:\n        return {}\n\n\ndef save_state(s: dict) -> None:\n    STATE.parent.mkdir(parents=True, exist_ok=True)\n    STATE.write_text(json.dumps(s, ensure_ascii=False, indent=2), encoding=\"utf-8\")\n\n\ndef node_name() -> str:\n    return os.environ.get(\"DARLING_NODE_NAME\") or platform.node()\n\n\ndef ensure_config(portal: str, state: dict) -> tuple[str, dict] | None:\n    \"\"\"Login if needed; fetch assigned network credentials from control plane.\"\"\"\n    token = state.get(\"token\")\n    email = os.environ.get(\"DARLING_EMAIL\")\n    password = os.environ.get(\"DARLING_PASSWORD\")\n\n    if not token and email and password:\n        r = api(portal, \"/api/auth/login\", \"POST\", {\"email\": email, \"password\": password})\n        if r.get(\"ok\"):\n            token = r[\"token\"]\n            state[\"token\"] = token\n            state[\"email\"] = email\n            save_state(state)\n            log(\"登录成功: \" + email)\n        else:\n            log(\"登录失败: \" + str(r.get(\"error\")))\n            return None\n\n    if not token:\n        log(\"未登录：设置 DARLING_EMAIL/DARLING_PASSWORD 或执行 darling-net login\")\n        return None\n\n    net_id = state.get(\"network_id\")\n    if not net_id:\n        nets = api(portal, \"/api/networks\", token=token)\n        if not nets.get(\"ok\"):\n            log(\"拉取网络列表失败: \" + str(nets.get(\"error\")))\n            return None\n        items = nets.get(\"networks\") or []\n        if not items:\n            log(\"账号下还没有网络，请先在官网创建网络\")\n            return None\n        net_id = items[0][\"id\"]\n        state[\"network_id\"] = net_id\n        save_state(state)\n\n    cfg = api(portal, f\"/api/networks/{net_id}/join\", \"POST\", {\"node_name\": node_name()}, token=token)\n    if not cfg.get(\"ok\"):\n        log(\"获取组网配置失败: \" + str(cfg.get(\"error\")))\n        return None\n    return token, cfg\n\n\ndef _parse_bytes(s) -> int:\n    \"\"\"Parse human byte strings from easytier-cli ('17.38 kB') into integer bytes.\"\"\"\n    if s is None or s == \"-\":\n        return 0\n    if isinstance(s, (int, float)):\n        return int(s)\n    t = str(s).strip().split()\n    if not t:\n        return 0\n    try:\n        v = float(t[0])\n    except ValueError:\n        return 0\n    unit = t[1].lower() if len(t) > 1 else \"b\"\n    mult = {\"b\": 1, \"kb\": 1024, \"mb\": 1024**2, \"gb\": 1024**3, \"tb\": 1024**4}.get(unit, 1)\n    return int(v * mult)\n\n\ndef collect_stats(rpc_port: int) -> dict:\n    \"\"\"Read local virtual IP and per-peer traffic from easytier-cli.\"\"\"\n    cli = ROOT / (\"easytier-cli.exe\" if WIN else \"easytier-cli\")\n    out = {\"virtual_ip\": None, \"rx_bytes\": 0, \"tx_bytes\": 0, \"peers\": []}\n    if not cli.exists():\n        return out\n    try:\n        r = subprocess.run([str(cli), \"-p\", f\"127.0.0.1:{rpc_port}\", \"-o\", \"json\", \"node\"],\n                           capture_output=True, text=True, timeout=5)\n        node = json.loads(r.stdout)\n        if isinstance(node, dict) and node.get(\"ipv4_addr\"):\n            out[\"virtual_ip\"] = node[\"ipv4_addr\"]\n    except Exception:\n        pass\n    try:\n        r = subprocess.run([str(cli), \"-p\", f\"127.0.0.1:{rpc_port}\", \"-o\", \"json\", \"peer\"],\n                           capture_output=True, text=True, timeout=5)\n        peers = json.loads(r.stdout)\n        if isinstance(peers, list):\n            for p in peers:\n                rx = _parse_bytes(p.get(\"rx_bytes\"))\n                tx = _parse_bytes(p.get(\"tx_bytes\"))\n                out[\"rx_bytes\"] += rx\n                out[\"tx_bytes\"] += tx\n                if p.get(\"hostname\") and p.get(\"cost\") != \"Local\":\n                    out[\"peers\"].append({\n                        \"hostname\": p.get(\"hostname\"),\n                        \"ip\": p.get(\"ipv4\") or \"relay\",\n                        \"rx_bytes\": rx,\n                        \"tx_bytes\": tx,\n                        \"lat_ms\": p.get(\"lat_ms\"),\n                        \"proto\": p.get(\"tunnel_proto\"),\n                    })\n    except Exception:\n        pass\n    return out\n\n\ndef build_cmd(cfg: dict) -> list[str]:\n    rpc_port = int(os.environ.get(\"DARLING_RPC_PORT\", \"15888\"))\n    cmd = [\n        str(CORE),\n        \"--network-name\", cfg[\"network_name\"],\n        \"--network-secret\", cfg[\"network_secret\"],\n        \"--rpc-portal\", f\"127.0.0.1:{rpc_port}\",\n        \"--dhcp\",\n    ]\n    if cfg.get(\"virtual_ipv4\"):\n        cmd += [\"--ipv4\", cfg[\"virtual_ipv4\"]]\n    for peer in cfg.get(\"relay_nodes\") or []:\n        cmd += [\"--peers\", peer]\n    return cmd\n\n\n\ndef main() -> int:\n    portal = os.environ.get(\"DARLING_PORTAL\", DEFAULT_PORTAL)\n    state = load_state()\n    proc: subprocess.Popen | None = None\n    last_attempt = 0.0\n    last_hb = time.time() - 59\n\n    log(f\"darling-net 守护进程启动 portal={portal} node={node_name()}\")\n    if not state.get(\"user_id\") and state.get(\"token\"):\n        try:\n            me = api(portal, \"/api/me\", \"GET\", token=state[\"token\"])\n            if me and me.get(\"ok\") and me.get(\"user\"):\n                state[\"user_id\"] = me[\"user\"][\"id\"]\n                save_state(state)\n        except Exception:\n            pass\n    while _running:\n        got = ensure_config(portal, state)\n        if not got:\n            time.sleep(30)\n            continue\n        token, cfg = got\n\n        if proc is None or proc.poll() is not None:\n            if proc is not None:\n                log(\"EasyTier 退出，正在重启 (code=%s)\" % proc.returncode)\n            cmd = build_cmd(cfg)\n            proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)\n            log(f\"已连接网络 {cfg['network_name']} 虚拟IP={cfg.get('virtual_ipv4')} PID={proc.pid}\")\n            last_attempt = time.time()\n\n        now = time.time()\n        if now - last_hb > 60:\n            rpc_port = int(os.environ.get(\"DARLING_RPC_PORT\", \"15888\"))\n            stats = collect_stats(rpc_port)\n            api(portal, \"/api/heartbeat\", \"POST\",\n                {\"network_id\": state.get(\"network_id\"), \"device_id\": f\"{state.get('user_id','')}:{node_name()}\", \"node_name\": node_name(),\n                 \"virtual_ip\": stats[\"virtual_ip\"], \"rx_bytes\": stats[\"rx_bytes\"],\n                 \"tx_bytes\": stats[\"tx_bytes\"], \"peers\": stats[\"peers\"]}, token=token)\n            last_hb = now\n\n        # Re-fetch config every 5 min so server-side changes take effect\n        if now - last_attempt > 300:\n            got = ensure_config(portal, state)\n            if got:\n                _, fresh = got\n                if fresh.get(\"network_secret\") != cfg.get(\"network_secret\"):\n                    log(\"网络配置已更新，重启 EasyTier\")\n                    proc.terminate()\n                    proc = None\n                    last_attempt = 0\n\n        time.sleep(5)\n\n    if proc and proc.poll() is None:\n        proc.terminate()\n        try:\n            proc.wait(timeout=5)\n        except subprocess.TimeoutExpired:\n            proc.kill()\n    log(\"守护进程已停止\")\n    return 0\n\n\nif __name__ == \"__main__\":\n    sys.exit(main())\n",
  'daemon/darling-net.service': "[Unit]\nDescription=darling-net headless mesh VPN daemon\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nType=simple\nWorkingDirectory=/home/darling/opt/darling-net\nEnvironment=DARLING_PORTAL=https://net.darling02.de5.net\nExecStart=/usr/bin/python3 /home/darling/opt/darling-net/daemon/daemon.py\nRestart=always\nRestartSec=5\n\n[Install]\nWantedBy=default.target\n",
};

// === index.js ===
// darling-net control plane.
// Browser device auth, multi-account profiles, networks,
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
  if (!token) return null;
  if (token.startsWith('dnk_')) {
    try {
      const rows = await env.DB.prepare('SELECT user_id, digest, id FROM api_keys WHERE prefix=?').bind(token.slice(0, 12)).all();
      for (const k of (rows.results || [])) {
        if (await verifyPassword(token, k.digest)) {
          const u = await env.DB.prepare('SELECT id, email, display_name, created_at FROM users WHERE id=?').bind(k.user_id).first();
          if (u) { env.DB.prepare('UPDATE api_keys SET last_used=? WHERE id=?').bind(Date.now(), k.id).run(); return u; }
        }
      }
    } catch {}
    return null;
  }
  const claims = await verifyToken(token, env.JWT_SECRET);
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

    if (path === '/mobile' && method === 'GET' && url.searchParams.get('apk') === '1') {
      return Response.redirect(new URL('/mobile.apk', req.url), 302);
    }
    if (path.startsWith('/raw/') && method === 'GET') {
      const rel = path.slice(5).replace(/^\/+/, '');
      if (!rel || rel.includes('..')) return err('无效路径', 400);
      if (FILES[rel] !== undefined) {
        return new Response(FILES[rel], { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' } });
      }
      if (rel.startsWith('engine-')) {
        return Response.redirect('https://gh.darling02.de5.net/DarlingZeroTwo-Cloud/darling-net/releases/download/v1.0.0/' + rel, 302);
      }
      return html('<!doctype html><meta charset=utf-8><body><h2>文件不存在</h2><p>' + esc(rel) + '</p></body>');
    }
    if (path === '/mobile.apk' && method === 'GET') {
      const cacheKey = new Request('https://apk.darling.local/v1.0.3.apk?t=1798346577');
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
      const a = await env.ASSETS.get('apk-0', 'arrayBuffer');
      const b = await env.ASSETS.get('apk-1', 'arrayBuffer');
      const buf = new Uint8Array(a.byteLength + b.byteLength);
      buf.set(new Uint8Array(a), 0);
      buf.set(new Uint8Array(b), a.byteLength);
      const resp = new Response(buf, { headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="darling-net-android-v1.0.0.apk"',
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'public, max-age=86400'
      }});
      ctx.waitUntil(caches.default.put(cacheKey, resp.clone()));
      return resp;
    }
    if (path === '/mobile' && method === 'GET') {
      return html(mobilePage());
    }
    if (path.startsWith('/invite/') && method === 'GET') {
      return html(invitePage(path.slice(8)));
    }
    if (path === '/' && method === 'GET') {
      return html(homePage());
    }
    if (path === '/downloads' && method === 'GET') {
      return html(downloadsPage());
    }
    if (['/install.sh', '/install-android.sh', '/install.ps1'].includes(path) && method === 'GET') {
      return new Response(path==='/install.sh'?INSTALL_SH:path==='/install-android.sh'?INSTALL_ANDROID_SH:INSTALL_PS1,{headers:{'Content-Type':path.endsWith('.ps1')?'text/plain; charset=utf-8':'text/plain; charset=utf-8','Cache-Control':'public, max-age=300'}});
    }
    if (path === '/admin' && method === 'GET') {
      const hdr = req.headers.get('Authorization') || '';
      const cookieTok = (req.headers.get('Cookie') || '').match(/dn_token=([^;]+)/)?.[1] || '';
      const t = hdr.startsWith('Bearer ') ? hdr.slice(7) : cookieTok;
      const u = t ? await auth(new Request(req.url, { headers: { Authorization: 'Bearer ' + t } }), env) : null;
      if (!u) return new Response(null, { status: 302, headers: { ...CORS, Location: '/login?key=web', 'Cache-Control': 'no-store' } });
      return html(adminPage());
    }
    if (path === '/login' && method === 'GET') {
      const key = url.searchParams.get('key') || '';
      const isWeb = key === 'web' || key === 'mobile' || !key;
      let deviceName = '';
      if (key && key !== 'web' && key !== 'mobile') {
        const sess = await env.DB.prepare('SELECT * FROM auth_sessions WHERE key=?').bind(key).first();
        if (!sess) return html('<!doctype html><html lang="zh"><meta charset="utf-8"><body style="font-family:system-ui;background:#0f172a;color:#e2e8f0;padding:40px"><h2>链接已失效</h2><p>请重新运行 darling-net login</p><p><a style="color:#60a5fa" href="/admin">打开管理面板</a></p></body></html>');
        if (sess.status === 'done') return html('<h2>已授权</h2><p>可以回到终端，设备会自动连接。</p>');
        deviceName = sess.device_name;
      }
      return html(loginPage(key, deviceName, isWeb));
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
      if (path === '/api/admin/devices' && method === 'GET') {
        const nets = await env.DB.prepare(`SELECT n.id FROM networks n JOIN members m ON m.network_id=n.id AND m.user_id=?`).bind(user.id).all();
        const ids = (nets.results || []).map(n => n.id);
        let devices = [];
        if (ids.length) {
          const ph = ids.map(() => '?').join(',');
          devices = (await env.DB.prepare(`SELECT * FROM devices WHERE network_id IN (${ph}) ORDER BY last_seen DESC`).bind(...ids).all()).results || [];
        }
        return json({ ok: true, devices });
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

      // --- Personal API keys (no expiry, created from settings on any client) ---
      if (path === '/api/keys' && method === 'GET') {
        const rows = await env.DB.prepare('SELECT id, name, prefix, secret, created_at, last_used FROM api_keys WHERE user_id=? ORDER BY created_at DESC').bind(user.id).all();
        return json({ ok: true, keys: rows.results || [] });
      }
      if (path === '/api/keys' && method === 'POST') {
        const b = await body(req);
        const name = String(b.name || '').trim().slice(0, 48) || '新密钥';
        const raw = 'dnk_' + randomId(12) + randomId(12);
        const digest = await hashPassword(raw);
        const id = randomId(10);
        await env.DB.prepare('INSERT INTO api_keys (id,user_id,name,prefix,digest,secret,created_at) VALUES (?,?,?,?,?,?,?)')
          .bind(id, user.id, name, raw.slice(0, 12), digest, raw, Date.now()).run();
        return json({ ok: true, key: raw, id, name, prefix: raw.slice(0, 12) }, 201);
      }
      if (path.startsWith('/api/keys/') && method === 'DELETE') {
        const id = decodeURIComponent(path.slice('/api/keys/'.length));
        await env.DB.prepare('DELETE FROM api_keys WHERE id=? AND user_id=?').bind(id, user.id).run();
        return json({ ok: true });
      }

      // --- Management actions ---
      if (path.startsWith('/api/admin/devices/') && method === 'DELETE') {
        const id = decodeURIComponent(path.slice('/api/admin/devices/'.length));
        await env.DB.prepare('DELETE FROM devices WHERE id=? AND user_id=?').bind(id, user.id).run();
        return json({ ok: true });
      }
      if (path.startsWith('/api/networks/') && method === 'DELETE') {
        const id = decodeURIComponent(path.slice('/api/networks/'.length));
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id=?').bind(id).first();
        if (!net) return err('网络不存在', 404);
        if (net.owner_id !== user.id) return err('只有创建者可以删除该网络', 403);
        await env.DB.prepare('DELETE FROM members WHERE network_id=?').bind(id).run();
        await env.DB.prepare('DELETE FROM invites WHERE network_id=?').bind(id).run();
        await env.DB.prepare('DELETE FROM devices WHERE network_id=? AND user_id=?').bind(id, user.id).run();
        await env.DB.prepare('DELETE FROM networks WHERE id=?').bind(id).run();
        return json({ ok: true });
      }
      if (path.startsWith('/api/invites/') && method === 'DELETE') {
        const code = decodeURIComponent(path.slice('/api/invites/'.length));
        const inv = await env.DB.prepare('SELECT * FROM invites WHERE code=?').bind(code).first();
        if (!inv) return err('邀请码不存在', 404);
        if (inv.created_by !== user.id) return err('无权撤销', 403);
        await env.DB.prepare('DELETE FROM invites WHERE code=?').bind(code).run();
        return json({ ok: true });
      }

      // --- Client connection profile (auto-generates TOML from account's network) ---
      if (path === '/api/config' && method === 'GET') {
        const netId = url.searchParams.get('network_id') || '';
        let secret = '';
        let name = '';
        if (netId) {
          const m = await env.DB.prepare('SELECT n.name, n.secret FROM networks n JOIN members m ON m.network_id=n.id AND m.user_id=? WHERE n.id=?').bind(user.id, netId).first();
          if (m) { name = m.name; secret = m.secret; }
        }
        if (!secret) {
          const m = await env.DB.prepare('SELECT n.id, n.name, n.secret FROM networks n JOIN members m ON m.network_id=n.id AND m.user_id=? ORDER BY m.created_at LIMIT 1').bind(user.id).first();
          if (m) { name = m.name; secret = m.secret; }
        }
        if (!secret) {
          const k = await env.DB.prepare('SELECT secret FROM api_keys WHERE user_id=? ORDER BY created_at DESC LIMIT 1').bind(user.id).first();
          secret = k?.secret || '';
          name = 'darling-net';
        }
        if (!secret) return err('还没有可用的网络或密钥，请先创建网络或访问密钥', 404);
        const peers = (env.RELAY_NODES || '').split(',').map(s => s.trim()).filter(Boolean);
        const toml = [
          'dhcp = true',
          'listeners = [',
          '    "tcp://0.0.0.0:11010",',
          '    "udp://0.0.0.0:11010",',
          '    "wg://0.0.0.0:11011",',
          '    "quic://0.0.0.0:11012",',
          '    "ws://0.0.0.0:11011/",',
          '    "faketcp://0.0.0.0:11013",',
          ']',
          'tcp_whitelist = []',
          'udp_whitelist = []',
          '',
          '[network_identity]',
          `network_name = ${JSON.stringify(name)}`,
          `network_secret = ${JSON.stringify(secret)}`,
          '',
          ...peers.flatMap(uri => ['[[peer]]', `uri = ${JSON.stringify(uri)}`, '']),
          '[flags]',
          '',
        ].join('\n');
        return json({ ok: true, network_name: name, network_secret: secret, peers, toml });
      }

      return err('未找到接口', 404);
    } catch (e) {
      return err('服务器错误: ' + String(e?.message || e), 500);
    }
  },
};

// Additional raw download endpoints served from this Worker (CF-accelerated)
