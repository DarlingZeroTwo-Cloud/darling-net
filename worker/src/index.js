// darling-net control plane.
// Browser device auth, multi-account profiles, networks,
// invitations, device registry, online IPs and traffic stats.

import { hashPassword, verifyPassword, signToken, verifyToken, randomId } from './crypto.js';
import { adminPage } from './admin.js';
import { homePage, downloadsPage } from './site.js';
import { invitePage } from './invite.js';
import { icon, M3_CSS } from './theme.js';
import { loginPage } from './login.js';
import { mobilePage } from './mobile.js';
import { INSTALL_SH, INSTALL_ANDROID_SH, INSTALL_PS1 } from './static.js';
import { FILES } from './files.js';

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

export default {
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
