#!/usr/bin/env python3
"""darling-net 核心层：EasyTier 进程管理 + 官方中继自动发现。

设计目标：
1. 通用虚拟组网（TCP/UDP 全协议，不只是游戏联机）
2. 自动复用 HMCL 陶瓦官方节点做免费中继，用户零填写
3. 为后续官网 / 账号登录预留 auth 接口（account.py）
"""
from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, asdict, field
from pathlib import Path

HOME = Path(__file__).resolve().parent
CORE_BIN = HOME / "easytier-core"
CLI_BIN = HOME / "easytier-cli"
CONFIG_FILE = HOME / "config.json"
PID_FILE = HOME / "easytier.pid"
LOG_FILE = HOME / "easytier.log"

NODE_LIST_URL = "https://terracotta.glavo.site/nodes"

# GNOME 残留 socks:// 代理会破坏本地 HTTP 请求
for _k in ("ALL_PROXY", "all_proxy", "HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy"):
    os.environ.pop(_k, None)
os.environ["NO_PROXY"] = "127.0.0.1,localhost,::1,0.0.0.0,.modelscope.cn"
os.environ["no_proxy"] = os.environ["NO_PROXY"]


def http_get(url: str, timeout: float = 8.0) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "darling-net/0.1"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def fetch_relay_nodes() -> list[str]:
    """拉取 HMCL 官方节点列表并解析为 EasyTier 可用的 tcp:// 中继地址。"""
    raw = json.loads(http_get(NODE_LIST_URL))
    nodes: list[str] = []
    for item in raw:
        u = item.get("url") if isinstance(item, dict) else (item if isinstance(item, str) else "")
        if not u:
            continue
        try:
            body = http_get(u, timeout=10).strip()
        except Exception:
            continue
        for line in body.splitlines():
            line = line.strip()
            if line.startswith(("tcp://", "udp://", "http://", "https://")) and "<" not in line:
                nodes.append(line)
    seen, out = set(), []
    for n in nodes:
        if n not in seen:
            seen.add(n)
            out.append(n)
    return out


@dataclass
class NetworkConfig:
    """一张组网的配置。"""
    network_name: str = "darling-net"
    network_secret: str = "darling-free-net"
    virtual_ipv4: str = ""            # 空 = 自动 DHCP 分配
    dhcp: bool = True
    relay_nodes: list[str] = field(default_factory=list)
    auto_relay: bool = True           # 自动从 HMCL 官方节点填充
    rpc_port: int = 15888
    listen_port: int = 0              # 0 = 随机
    enable_vpn: bool = False          # 是否接管全局路由（默认只做虚拟网卡）
    # 预留：官网 / 账号体系，当前为空表示离线免费模式
    account_token: str = ""
    portal_url: str = ""

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def load(cls) -> "NetworkConfig":
        try:
            d = json.loads(CONFIG_FILE.read_text())
            return cls(**{k: v for k, v in d.items() if k in cls.__dataclass_fields__})
        except Exception:
            return cls()

    def save(self) -> None:
        CONFIG_FILE.write_text(json.dumps(self.to_dict(), ensure_ascii=False, indent=2))


def effective_relays(cfg: NetworkConfig) -> list[str]:
    if cfg.auto_relay:
        try:
            return fetch_relay_nodes()
        except Exception:
            pass
    return list(cfg.relay_nodes)


def build_args(cfg: NetworkConfig, relays: list[str]) -> list[str]:
    """按 easytier-core 2.7.2 的真实参数名构造命令行。"""
    args = [str(CORE_BIN),
            "--network-name", cfg.network_name,
            "--network-secret", cfg.network_secret,
            "--rpc-portal", f"127.0.0.1:{cfg.rpc_port}"]
    if cfg.dhcp:
        args.append("--dhcp")
    elif cfg.virtual_ipv4:
        args += ["--ipv4", cfg.virtual_ipv4]
    if cfg.listen_port:
        args += ["--listeners", f"tcp://0.0.0.0:{cfg.listen_port}"]
    peers = [r for r in relays if r.startswith(("tcp://", "udp://", "ws://", "wss://"))]
    if peers:
        args += ["--peers", *peers]
    return args


def pid() -> int | None:
    try:
        p = int(PID_FILE.read_text().strip())
        os.kill(p, 0)
        return p
    except Exception:
        return None


def start(cfg: NetworkConfig | None = None) -> tuple[bool, str]:
    cfg = cfg or NetworkConfig.load()
    if pid() is not None:
        return True, f"已在运行（PID {pid()}）"
    if not CORE_BIN.exists():
        return False, f"缺少核心 {CORE_BIN}"
    relays = effective_relays(cfg)
    args = build_args(cfg, relays)
    with LOG_FILE.open("ab") as log:
        proc = subprocess.Popen(args, stdout=log, stderr=subprocess.STDOUT,
                                start_new_session=True)
    PID_FILE.write_text(str(proc.pid))
    time.sleep(1.0)
    if proc.poll() is not None:
        return False, f"核心启动失败（退出码 {proc.returncode}），见 {LOG_FILE}"
    return True, f"已启动（PID {proc.pid}），网络={cfg.network_name}，中继 {len(relays)} 个"


def stop() -> tuple[bool, str]:
    p = pid()
    if p is None:
        return True, "未在运行"
    try:
        os.killpg(os.getpgid(p), signal.SIGTERM)
    except Exception:
        try:
            os.kill(p, signal.SIGTERM)
        except Exception:
            pass
    PID_FILE.unlink(missing_ok=True)
    return True, f"已停止（PID {p}）"


def status() -> dict:
    p = pid()
    cfg = NetworkConfig.load()
    out: dict = {"running": p is not None, "pid": p, "config": cfg.to_dict()}
    if p is not None and CLI_BIN.exists():
        try:
            r = subprocess.run([str(CLI_BIN), "-p", f"127.0.0.1:{cfg.rpc_port}", "-o", "json", "node"],
                               capture_output=True, text=True, timeout=5)
            if r.returncode == 0:
                out["node"] = json.loads(r.stdout)
        except Exception:
            pass
    return out


def cli(*args: str) -> str:
    """调用 easytier-cli。2.7.2 起必须显式指定 RPC portal，否则连不上本地核心。"""
    if not CLI_BIN.exists():
        return "缺少 easytier-cli"
    cfg = NetworkConfig.load()
    try:
        r = subprocess.run([str(CLI_BIN), "-p", f"127.0.0.1:{cfg.rpc_port}", *args],
                           capture_output=True, text=True, timeout=10)
        return (r.stdout + r.stderr).strip()
    except Exception as e:
        return f"CLI 失败：{e}"
