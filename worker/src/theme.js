// Material 3 design system: tonal palette, shape scale, typography, SVG icons.

export const ICONS = {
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

export function icon(name, size = 20, cls = '') {
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[name] || ICONS.logo}</svg>`;
}

export const M3_CSS = `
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
