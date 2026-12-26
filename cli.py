#!/usr/bin/env python3
"""darling-net 命令行入口。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import core


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "tui"
    if cmd == "tui":
        import tui
        tui.main()
    elif cmd == "start":
        print(core.start()[1])
    elif cmd == "stop":
        print(core.stop()[1])
    elif cmd == "status":
        st = core.status()
        cfg = st["config"]
        node = st.get("node") or {}
        print(f"running={st['running']} pid={st['pid']}")
        print(f"网络={cfg['network_name']}  密钥={cfg['network_secret']}")
        print(f"虚拟IP={node.get('ipv4_addr') or ('DHCP 自动分配' if st['running'] else '未连接')}")
        print(f"RPC=127.0.0.1:{cfg['rpc_port']}  自动中继={'开' if cfg['auto_relay'] else '关'}")
        if node:
            print(f"主机名={node.get('hostname')}  版本={node.get('version')}")
    elif cmd == "nodes":
        for n in core.fetch_relay_nodes():
            print(n)
    elif cmd == "peers":
        print(core.cli("peer"))
    elif cmd == "routes":
        print(core.cli("route"))
    elif cmd == "cli":
        print(core.cli(*sys.argv[2:]))
    else:
        print(f"未知命令：{cmd}")


if __name__ == "__main__":
    main()
