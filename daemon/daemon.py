#!/usr/bin/env python3
"""darling-net headless daemon — Tailscale-style auto-connect.

No TUI. Runs as a user systemd service: logs in (or uses saved token),
fetches network config from the control plane, starts EasyTier with the
server-issued network name/secret/relays, and renews heartbeat every 60s.
"""
import json
import os
import platform
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIN = os.name == "nt"
CORE = ROOT / ("easytier-core.exe" if WIN else "easytier-core")
CFG_DIR = Path(os.environ.get("DARLING_NET_CONFIG") or (Path.home() / ".config" / "darling-net"))
STATE = CFG_DIR / "state.json"
LOG = Path(os.environ.get("DARLING_NET_CACHE") or (Path.home() / ".cache" / "darling-net")) / "daemon.log"
DEFAULT_PORTAL = "https://net.darling02.de5.net"

_running = True


def _stop(_sig, _frame):
    global _running
    _running = False


signal.signal(signal.SIGTERM, _stop)
signal.signal(signal.SIGINT, _stop)


def log(msg: str) -> None:
    LOG.parent.mkdir(parents=True, exist_ok=True)
    line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line, flush=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def api(portal: str, path: str, method: str = "GET", data: dict | None = None, token: str | None = None):
    url = portal.rstrip("/") + path
    raw = json.dumps(data).encode() if data is not None else None
    headers = {"Content-Type": "application/json", "User-Agent": "darling-net-daemon/1.0 (+https://net.darling02.de5.net)"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url, data=raw, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return {"ok": False, "error": e.read().decode()[:300], "status": e.code}
    except Exception as e:
        return {"ok": False, "error": str(e)}


def load_state() -> dict:
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_state(s: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(s, ensure_ascii=False, indent=2), encoding="utf-8")


def node_name() -> str:
    return os.environ.get("DARLING_NODE_NAME") or platform.node()


def ensure_config(portal: str, state: dict) -> tuple[str, dict] | None:
    """Login if needed; fetch assigned network credentials from control plane."""
    token = state.get("token")
    email = os.environ.get("DARLING_EMAIL")
    password = os.environ.get("DARLING_PASSWORD")

    if not token and email and password:
        r = api(portal, "/api/auth/login", "POST", {"email": email, "password": password})
        if r.get("ok"):
            token = r["token"]
            state["token"] = token
            state["email"] = email
            save_state(state)
            log("登录成功: " + email)
        else:
            log("登录失败: " + str(r.get("error")))
            return None

    if not token:
        log("未登录：设置 DARLING_EMAIL/DARLING_PASSWORD 或执行 darling-net login")
        return None

    net_id = state.get("network_id")
    if not net_id:
        nets = api(portal, "/api/networks", token=token)
        if not nets.get("ok"):
            log("拉取网络列表失败: " + str(nets.get("error")))
            return None
        items = nets.get("networks") or []
        if not items:
            log("账号下还没有网络，请先在官网创建网络")
            return None
        net_id = items[0]["id"]
        state["network_id"] = net_id
        save_state(state)

    cfg = api(portal, f"/api/networks/{net_id}/join", "POST", {"node_name": node_name()}, token=token)
    if not cfg.get("ok"):
        log("获取组网配置失败: " + str(cfg.get("error")))
        return None
    return token, cfg


def _parse_bytes(s) -> int:
    """Parse human byte strings from easytier-cli ('17.38 kB') into integer bytes."""
    if s is None or s == "-":
        return 0
    if isinstance(s, (int, float)):
        return int(s)
    t = str(s).strip().split()
    if not t:
        return 0
    try:
        v = float(t[0])
    except ValueError:
        return 0
    unit = t[1].lower() if len(t) > 1 else "b"
    mult = {"b": 1, "kb": 1024, "mb": 1024**2, "gb": 1024**3, "tb": 1024**4}.get(unit, 1)
    return int(v * mult)


def collect_stats(rpc_port: int) -> dict:
    """Read local virtual IP and per-peer traffic from easytier-cli."""
    cli = ROOT / ("easytier-cli.exe" if WIN else "easytier-cli")
    out = {"virtual_ip": None, "rx_bytes": 0, "tx_bytes": 0, "peers": []}
    if not cli.exists():
        return out
    try:
        r = subprocess.run([str(cli), "-p", f"127.0.0.1:{rpc_port}", "-o", "json", "node"],
                           capture_output=True, text=True, timeout=5)
        node = json.loads(r.stdout)
        if isinstance(node, dict) and node.get("ipv4_addr"):
            out["virtual_ip"] = node["ipv4_addr"]
    except Exception:
        pass
    try:
        r = subprocess.run([str(cli), "-p", f"127.0.0.1:{rpc_port}", "-o", "json", "peer"],
                           capture_output=True, text=True, timeout=5)
        peers = json.loads(r.stdout)
        if isinstance(peers, list):
            for p in peers:
                rx = _parse_bytes(p.get("rx_bytes"))
                tx = _parse_bytes(p.get("tx_bytes"))
                out["rx_bytes"] += rx
                out["tx_bytes"] += tx
                if p.get("hostname") and p.get("cost") != "Local":
                    out["peers"].append({
                        "hostname": p.get("hostname"),
                        "ip": p.get("ipv4") or "relay",
                        "rx_bytes": rx,
                        "tx_bytes": tx,
                        "lat_ms": p.get("lat_ms"),
                        "proto": p.get("tunnel_proto"),
                    })
    except Exception:
        pass
    return out


def build_cmd(cfg: dict) -> list[str]:
    rpc_port = int(os.environ.get("DARLING_RPC_PORT", "15888"))
    cmd = [
        str(CORE),
        "--network-name", cfg["network_name"],
        "--network-secret", cfg["network_secret"],
        "--rpc-portal", f"127.0.0.1:{rpc_port}",
        "--dhcp",
    ]
    if cfg.get("virtual_ipv4"):
        cmd += ["--ipv4", cfg["virtual_ipv4"]]
    for peer in cfg.get("relay_nodes") or []:
        cmd += ["--peers", peer]
    return cmd



def main() -> int:
    portal = os.environ.get("DARLING_PORTAL", DEFAULT_PORTAL)
    state = load_state()
    proc: subprocess.Popen | None = None
    last_attempt = 0.0
    last_hb = time.time() - 59

    log(f"darling-net 守护进程启动 portal={portal} node={node_name()}")
    if not state.get("user_id") and state.get("token"):
        try:
            me = api(portal, "/api/me", "GET", token=state["token"])
            if me and me.get("ok") and me.get("user"):
                state["user_id"] = me["user"]["id"]
                save_state(state)
        except Exception:
            pass
    while _running:
        got = ensure_config(portal, state)
        if not got:
            time.sleep(30)
            continue
        token, cfg = got

        if proc is None or proc.poll() is not None:
            if proc is not None:
                log("EasyTier 退出，正在重启 (code=%s)" % proc.returncode)
            cmd = build_cmd(cfg)
            proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
            log(f"已连接网络 {cfg['network_name']} 虚拟IP={cfg.get('virtual_ipv4')} PID={proc.pid}")
            last_attempt = time.time()

        now = time.time()
        if now - last_hb > 60:
            rpc_port = int(os.environ.get("DARLING_RPC_PORT", "15888"))
            stats = collect_stats(rpc_port)
            api(portal, "/api/heartbeat", "POST",
                {"network_id": state.get("network_id"), "device_id": f"{state.get('user_id','')}:{node_name()}", "node_name": node_name(),
                 "virtual_ip": stats["virtual_ip"], "rx_bytes": stats["rx_bytes"],
                 "tx_bytes": stats["tx_bytes"], "peers": stats["peers"]}, token=token)
            last_hb = now

        # Re-fetch config every 5 min so server-side changes take effect
        if now - last_attempt > 300:
            got = ensure_config(portal, state)
            if got:
                _, fresh = got
                if fresh.get("network_secret") != cfg.get("network_secret"):
                    log("网络配置已更新，重启 EasyTier")
                    proc.terminate()
                    proc = None
                    last_attempt = 0

        time.sleep(5)

    if proc and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
    log("守护进程已停止")
    return 0


if __name__ == "__main__":
    sys.exit(main())
