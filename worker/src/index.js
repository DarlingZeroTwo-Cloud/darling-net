// darling-net control plane — Cloudflare Workers + D1.
// Tailscale-style: accounts -> networks -> members -> invitations -> daemon auto-connect.

import { hashPassword, verifyPassword, signToken, verifyToken, randomId } from './crypto.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', ...extra },
  });
}
function err(message, status = 400) {
  return json({ ok: false, error: message }, status);
}
async function body(req) {
  try { return await req.json(); } catch { return {}; }
}
async function auth(req, env) {
  const h = req.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const claims = token ? await verifyToken(token, env.JWT_SECRET) : null;
  if (!claims) return null;
  const user = await env.DB.prepare('SELECT id, email, display_name, created_at FROM users WHERE id = ?')
    .bind(claims.sub).first();
  return user || null;
}
function secret(env, key, fallback) {
  return env[key] || fallback;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    // Health / bootstrap info
    if (path === '/' || path === '/health') {
      return json({ ok: true, service: 'darling-net', version: '1.0.0', mode: 'control-plane' });
    }
    if (path === '/api/config') {
      return json({
        ok: true,
        relay_nodes: (secret(env, 'RELAY_NODES', '') || '').split(',').map(s => s.trim()).filter(Boolean),
        node_list_url: secret(env, 'NODE_LIST_URL', 'https://terracotta.glavo.site/nodes'),
        daemon_min_version: '1.0.0',
      });
    }

    try {
      // --- Auth ---
      if (path === '/api/auth/register' && method === 'POST') {
        const b = await body(req);
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        if (!email.includes('@') || password.length < 6) return err('邮箱或密码不合法（密码至少 6 位）');
        const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (exists) return err('邮箱已注册', 409);
        const id = randomId(8);
        const hash = await hashPassword(password);
        await env.DB.prepare('INSERT INTO users (id, email, display_name, password_hash, created_at) VALUES (?,?,?,?,?)')
          .bind(id, email, String(b.display_name || email.split('@')[0]), hash, Date.now()).run();
        const token = await signToken({ sub: id }, env.JWT_SECRET);
        return json({ ok: true, token, user: { id, email } }, 201);
      }
      if (path === '/api/auth/login' && method === 'POST') {
        const b = await body(req);
        const email = String(b.email || '').trim().toLowerCase();
        const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
        if (!row || !(await verifyPassword(String(b.password || ''), row.password_hash))) return err('邮箱或密码错误', 401);
        const token = await signToken({ sub: row.id }, env.JWT_SECRET);
        return json({ ok: true, token, user: { id: row.id, email: row.email, display_name: row.display_name } });
      }

      const user = await auth(req, env);
      if (!user) return err('请先登录', 401);

      if (path === '/api/me') return json({ ok: true, user });

      // --- Networks ---
      if (path === '/api/networks' && method === 'GET') {
        const rows = await env.DB.prepare(`
          SELECT n.*, m.role AS my_role FROM networks n
          JOIN members m ON m.network_id = n.id AND m.user_id = ?
          ORDER BY n.created_at DESC
        `).bind(user.id).all();
        return json({ ok: true, networks: rows.results || [] });
      }
      if (path === '/api/networks' && method === 'POST') {
        const b = await body(req);
        const name = String(b.name || '').trim();
        if (!name || name.length > 64) return err('网络名不能为空且不超过 64 字符');
        const id = randomId(8);
        const secret = randomId(16);
        await env.DB.prepare('INSERT INTO networks (id, name, secret, owner_id, created_at) VALUES (?,?,?,?,?)')
          .bind(id, name, secret, user.id, Date.now()).run();
        await env.DB.prepare('INSERT INTO members (network_id, user_id, role, created_at) VALUES (?,?,?,?)')
          .bind(id, user.id, 'owner', Date.now()).run();
        return json({ ok: true, network: { id, name, secret, owner_id: user.id } }, 201);
      }
      if (path.startsWith('/api/networks/') && method === 'GET') {
        const id = path.split('/')[3];
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id = ?').bind(id).first();
        if (!net) return err('网络不存在', 404);
        const member = await env.DB.prepare('SELECT role FROM members WHERE network_id = ? AND user_id = ?')
          .bind(id, user.id).first();
        if (!member) return err('无权访问该网络', 403);
        const members = await env.DB.prepare(`
          SELECT m.user_id, m.role, m.virtual_ip, m.node_name, m.online, m.last_seen, u.email, u.display_name
          FROM members m JOIN users u ON u.id = m.user_id WHERE m.network_id = ?
        `).bind(id).all();
        return json({ ok: true, network: net, members: members.results || [] });
      }
      if (path.startsWith('/api/networks/') && path.endsWith('/join') && method === 'POST') {
        // Daemon auto-connect: submits this machine's node info, gets network secret + assigned IP.
        const netId = path.split('/')[3];
        const b = await body(req);
        const nodeName = String(b.node_name || user.display_name || user.email).slice(0, 64);
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id = ?').bind(netId).first();
        if (!net) return err('网络不存在', 404);
        const member = await env.DB.prepare('SELECT * FROM members WHERE network_id = ? AND user_id = ?')
          .bind(netId, user.id).first();
        if (!member) return err('你不在该网络中，请先用邀请码加入', 403);
        const virtualIp = member.virtual_ip || `10.126.${(parseInt(netId.slice(0, 2), 16) % 200) + 10}.${(parseInt(netId.slice(2, 4), 16) % 240) + 10}`;
        await env.DB.prepare(`
          UPDATE members SET virtual_ip=?, node_name=?, online=1, last_seen=? WHERE network_id=? AND user_id=?
        `).bind(virtualIp, nodeName, Date.now(), netId, user.id).run();
        return json({
          ok: true,
          network_name: `dn-${net.id}`,
          network_secret: net.secret,
          virtual_ipv4: virtualIp,
          relay_nodes: (secret(env, 'RELAY_NODES', '') || '').split(',').map(s => s.trim()).filter(Boolean),
          node_list_url: secret(env, 'NODE_LIST_URL', 'https://terracotta.glavo.site/nodes'),
        });
      }

      // --- Invitations ---
      if (path === '/api/invites' && method === 'POST') {
        const b = await body(req);
        const netId = String(b.network_id || '');
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id = ?').bind(netId).first();
        if (!net) return err('网络不存在', 404);
        const member = await env.DB.prepare('SELECT role FROM members WHERE network_id = ? AND user_id = ?')
          .bind(netId, user.id).first();
        if (!member || (member.role !== 'owner' && member.role !== 'admin')) return err('只有管理员可邀请', 403);
        const code = randomId(12);
        const expires = Date.now() + (Number(b.ttl_hours) || 72) * 3600000;
        await env.DB.prepare('INSERT INTO invites (code, network_id, created_by, expires_at, used_at) VALUES (?,?,?,?,NULL)')
          .bind(code, netId, user.id, expires).run();
        return json({ ok: true, code, invite_url: `https://${url.host}/invite/${code}`, expires_at: expires }, 201);
      }
      if (path === '/api/invites/redeem' && method === 'POST') {
        const b = await body(req);
        const code = String(b.code || '').trim();
        const inv = await env.DB.prepare('SELECT * FROM invites WHERE code = ?').bind(code).first();
        if (!inv) return err('邀请码无效', 404);
        if (inv.used_at) return err('邀请码已使用', 409);
        if (inv.expires_at < Date.now()) return err('邀请码已过期', 410);
        const exists = await env.DB.prepare('SELECT role FROM members WHERE network_id=? AND user_id=?')
          .bind(inv.network_id, user.id).first();
        if (!exists) {
          const maxRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM members WHERE network_id=?').bind(inv.network_id).first();
          const ip = `10.126.${(parseInt(inv.network_id.slice(0, 2), 16) % 200) + 10}.${(Number(maxRow?.c || 0) + 10) % 240 + 10}`;
          await env.DB.prepare('INSERT INTO members (network_id, user_id, role, virtual_ip, created_at) VALUES (?,?,?,?,?)')
            .bind(inv.network_id, user.id, 'member', ip, Date.now()).run();
        }
        await env.DB.prepare('UPDATE invites SET used_at=? WHERE code=?').bind(Date.now(), code).run();
        const net = await env.DB.prepare('SELECT * FROM networks WHERE id=?').bind(inv.network_id).first();
        return json({ ok: true, network_id: net.id, network_name: net.name });
      }

      // --- Daemon heartbeat ---
      if (path === '/api/heartbeat' && method === 'POST') {
        const b = await body(req);
        await env.DB.prepare('UPDATE members SET online=1, last_seen=?, node_name=COALESCE(?, node_name) WHERE user_id=? AND network_id=?')
          .bind(Date.now(), b.node_name ? String(b.node_name).slice(0, 64) : null, user.id, String(b.network_id || '')).run();
        return json({ ok: true });
      }

      return err('未找到接口', 404);
    } catch (e) {
      return err('服务器错误: ' + String(e?.message || e), 500);
    }
  },
};
