#!/usr/bin/env python3
"""darling-net CLI — Tailscale-equivalent commands.

  darling-net login          -> prints browser auth URL, opens browser; if already
                                logged in, tells you and offers `add` for another account
  darling-net add            -> add/switch another account (browser auth)
  darling-net logout         -> log out current profile
  darling-net switch         -> switch between saved accounts
  darling-net status         -> connection status, virtual IP, peers
  darling-net up / down      -> start / stop the headless daemon
  darling-net admin          -> print admin console URL
"""
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

WIN = os.name == "nt"
CORE = Path(__file__).resolve().parent / ("easytier-core.exe" if WIN else "easytier-core")

PORTAL = os.environ.get("DARLING_PORTAL", "https://net.darling02.de5.net")
BASE = Path(os.environ.get("DARLING_NET_CONFIG") or (Path.home() / ".config" / "darling-net"))
PROFILES = BASE / "profiles"
ACTIVE = BASE / "active"
CLI = Path(__file__).resolve().parent / ("easytier-cli.exe" if WIN else "easytier-cli")
TASK = "darling-net"

def _svc(action):
    """Cross-platform headless daemon control."""
    if sys.platform != "win32":
        subprocess.run(["systemctl", "--user", action, "darling-net.service"], check=False)
        return
    if action == "restart":
        subprocess.run(["schtasks.exe", "/End", "/TN", TASK, "/F"], capture_output=True)
        time.sleep(0.5)
        subprocess.run(["schtasks.exe", "/Run", "/TN", TASK], capture_output=True)
    elif action in ("start", "stop"):
        subprocess.run(["schtasks.exe", "/End" if action == "stop" else "/Run", "/TN", TASK, "/F"], capture_output=True)



def _api(path, method="GET", data=None, token=None):
    raw = json.dumps(data).encode() if data is not None else None
    headers = {"Content-Type": "application/json", "User-Agent": "darling-net-cli/2.0"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(PORTAL + path, data=raw, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read().decode())
    except Exception as e:
        return {"ok": False, "error": str(e)}


def _profiles() -> dict:
    try:
        return json.loads((PROFILES / "index.json").read_text())
    except Exception:
        return {}


def _save_profiles(p: dict) -> None:
    PROFILES.mkdir(parents=True, exist_ok=True)
    (PROFILES / "index.json").write_text(json.dumps(p, ensure_ascii=False, indent=2))


def _active() -> str:
    try:
        return ACTIVE.read_text().strip()
    except Exception:
        return ""


def _set_active(name: str) -> None:
    ACTIVE.write_text(name)


def _profile_file(name: str) -> Path:
    return PROFILES / (name + ".json")


def _load_profile(name: str) -> dict:
    try:
        return json.loads(_profile_file(name).read_text())
    except Exception:
        return {}


def _save_profile(name: str, d: dict) -> None:
    PROFILES.mkdir(parents=True, exist_ok=True)
    _profile_file(name).write_text(json.dumps(d, ensure_ascii=False, indent=2))


def _sync_daemon() -> None:
    """Write the active profile to the daemon's state.json and restart it."""
    name = _active()
    p = _load_profile(name)
    state = dict(p)
    state["profile"] = name
    state_path = BASE / "state.json"
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2))
    _svc("restart")


def _device_auth(label: str) -> None:
    r = _api("/api/auth/device/start", "POST", {"device_name": label})
    if not r.get("ok"):
        print("无法发起登录:", r.get("error"))
        sys.exit(1)
    key = r["key"]
    url = r.get("login_url") or (PORTAL + "/login?key=" + urllib.parse.quote(key))
    print("\n请在浏览器中打开以下链接登录并授权：")
    print("  " + url + "\n")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    print("等待浏览器授权...", flush=True)
    for _ in range(120):
        time.sleep(2)
        s = _api("/api/auth/device/poll?key=" + urllib.parse.quote(key))
        if s.get("status") == "done" and s.get("token"):
            u = s.get("user") or {}
            email = u.get("email") or "account"
            name = email.split("@")[0]
            p = _load_profile(name)
            p.update({"token": s["token"], "email": email, "user_id": u.get("id")})
            _save_profile(name, p)
            idx = _profiles()
            idx[name] = email
            _save_profiles(idx)
            _set_active(name)
            _sync_daemon()
            print(f"✅ 已登录 {email}（配置 {name}），守护进程已自动连接")
            return
        if s.get("status") == "expired":
            print("链接已过期，请重新运行")
            sys.exit(1)
    print("超时，请重试")
    sys.exit(1)


def cmd_login() -> None:
    name = _active()
    if name and _load_profile(name).get("token"):
        print(f"已登录账号：{_load_profile(name).get('email')}（配置 {name}）")
        print("如需添加/切换账号，请运行：darling-net add")
        return
    _device_auth("darling-pc")


def cmd_add() -> None:
    print("添加新账号（不会移除已有账号）")
    _device_auth("darling-pc")


def cmd_switch() -> None:
    idx = _profiles()
    if not idx:
        print("没有已保存的账号，请先运行 darling-net login")
        return
    print("已保存的账号：")
    for i, (name, email) in enumerate(idx.items(), 1):
        mark = " ← 当前" if name == _active() else ""
        print(f"  {i}. {name} ({email}){mark}")
    if len(sys.argv) > 2:
        choice = sys.argv[2]
        target = choice if choice in idx else (list(idx)[int(choice) - 1] if choice.isdigit() and 1 <= int(choice) <= len(idx) else None)
        if not target:
            print("无效选择")
            return
        _set_active(target)
        _sync_daemon()
        print(f"✅ 已切换到 {idx[target]}")
        return
    print("用法：darling-net switch <编号或配置名>")


def cmd_logout() -> None:
    name = _active()
    if not name:
        print("未登录")
        return
    p = _load_profile(name)
    if p.get("token"):
        _api("/api/auth/logout", "POST", {}, token=p["token"])
    p.pop("token", None)
    _save_profile(name, p)
    idx = _profiles()
    idx.pop(name, None)
    _save_profiles(idx)
    others = list(idx)
    if others:
        _set_active(others[0])
        _sync_daemon()
        print(f"已退出 {name}，切换到 {idx[others[0]]}")
    else:
        ACTIVE.unlink(missing_ok=True)
        _svc("stop")
        print("已退出并停止守护进程")


def cmd_status() -> None:
    name = _active()
    p = _load_profile(name)
    print(f"账号: {p.get('email') or '未登录'}  (配置 {name or '-'})")
    st = _api("/api/status", token=p.get("token"))
    if st.get("ok"):
        print(f"服务端: 在线设备 {st.get('online_count')}，网络 {st.get('network_count')}")
    if CLI.exists():
        subprocess.run([str(CLI), "-p", "127.0.0.1:15888", "node"], check=False)
        subprocess.run([str(CLI), "-p", "127.0.0.1:15888", "peer"], check=False)
    elif WIN:
        print("节点状态请查看管理面板: " + PORTAL + "/admin")


def cmd_up() -> None:
    _svc("start")
    print("守护进程已启动（开机自启已开启）")


def cmd_down() -> None:
    _svc("stop")
    print("守护进程已停止")


def cmd_accounts() -> None:
    idx = _profiles()
    active = _active()
    if not idx:
        print("暂无已保存账号，运行 darling-net login 添加")
        return
    for name, email in idx.items():
        mark = "*" if name == active else " "
        print(f" {mark} {name:16s} {email}")


def cmd_accounts() -> None:
    idx = _profiles()
    active = _active()
    if not idx:
        print("还没有已保存的账号，运行 darling-net login")
        return
    for name, email in idx.items():
        mark = "*" if name == active else " "
        print(f"{mark} {name:16s} {email}")


def cmd_list() -> None:
    """Tailscale `tailscale list`: show all devices in the network."""
    st = _load_profile(_active())
    if not st:
        print("未登录，运行 darling-net login")
        return
    try:
        d = _api("/api/admin/overview", token=st.get("token"))
    except Exception as e:
        print("获取设备列表失败:", e)
        return
    if not d.get("ok"):
        print("获取设备列表失败:", d.get("error"))
        return
    print(f"在线设备 {d['online_count']} 台  ↓{d['total_rx']}B  ↑{d['total_tx']}B")
    print(f"{'机器名':<22}{'虚拟IP':<20}{'状态':<8}{'接收':<12}{'发送':<12}")
    for x in d.get("devices", []):
        print(f"{x.get('node_name') or '-':<22}{x.get('virtual_ip') or '-':<20}"
              f"{'在线' if x.get('online') else '离线':<8}{x.get('rx_bytes',0):<12}{x.get('tx_bytes',0):<12}")


def cmd_web() -> None:
    """Tailscale `tailscale web`: open the admin console."""
    cmd_admin()


def cmd_ip() -> None:
    """Tailscale `tailscale ip`: print virtual IP address."""
    cmd_status()


def cmd_admin() -> None:
    url = PORTAL + "/admin"
    print(url)
    try:
        webbrowser.open(url)
    except Exception:
        pass


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    cmds = {
        "login": cmd_login,
        "add": cmd_add,
        "switch": cmd_switch,
        "logout": cmd_logout,
        "status": cmd_status,
        "up": cmd_up,
        "down": cmd_down,
        "admin": cmd_admin,
        "accounts": cmd_accounts,
        "list": cmd_list,
        "web": cmd_web,
        "ip": cmd_ip,
    }
    if cmd in cmds:
        cmds[cmd]()
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
