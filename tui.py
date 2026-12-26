#!/usr/bin/env python3
"""darling-net TUI：通用虚拟组网（TCP/UDP 全协议）控制台。"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

try:
    import core
    import account
except ImportError:
    pass

from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, Vertical
from textual.widgets import Button, Header, Footer, Input, Label, Log, Static

PY = Path(__file__).resolve().parent


class DarlingNet(App):
    TITLE = "darling-net · 免费通用组网（TCP/UDP）"
    BINDINGS = [
        Binding("q", "quit", "退出"),
        Binding("s", "toggle", "启动/停止"),
        Binding("r", "refresh", "刷新状态"),
    ]
    CSS = """
    #top { height: auto; padding: 1; }
    #status { height: 8; border: solid green; padding: 1; }
    #cfg { height: auto; border: solid cyan; padding: 1; }
    #cfg Input { width: 1fr; }
    #row { height: 3; }
    #row Button { margin-right: 1; }
    #relays { height: 6; border: solid blue; padding: 1; }
    #log { height: 1fr; border: solid gray; padding: 1; }
    """

    def compose(self) -> ComposeResult:
        yield Header()
        with Vertical():
            yield Static("状态：加载中…", id="status")
            with Vertical(id="cfg"):
                yield Label("网络名 / 密钥（同网设备必须一致）")
                with Horizontal():
                    yield Input(value="darling-net", placeholder="网络名", id="in-name")
                    yield Input(value="darling-free-net", placeholder="网络密钥", id="in-secret")
                yield Static("中继节点：自动从 HMCL 官方节点拉取，无需填写", id="relays")
            with Horizontal(id="row"):
                yield Button("启动 / 重建", id="b-start", variant="success")
                yield Button("停止", id="b-stop", variant="warning")
                yield Button("刷新节点", id="b-nodes", variant="primary")
                yield Button("查看节点", id="b-peers")
                yield Button("保存配置", id="b-save")
                yield Button("账号（预留）", id="b-account")
            yield Log(id="log")
        yield Footer()

    def on_mount(self) -> None:
        cfg = core.NetworkConfig.load()
        self.query_one("#in-name", Input).value = cfg.network_name
        self.query_one("#in-secret", Input).value = cfg.network_secret
        self.set_interval(3.0, self.refresh_status)
        self.log_msg(f"核心：{core.CORE_BIN.name if core.CORE_BIN.exists() else '未就绪'}")
        self.log_msg("当前为离线免费模式；已为官网/账号登录预留 account.py 接口")
        self.refresh_status()
        self.refresh_nodes()

    def log_msg(self, msg: str) -> None:
        for line in str(msg).splitlines() or [""]:
            self.query_one("#log", Log).write_line(line)

    def refresh_status(self) -> None:
        st = core.status()
        cfg = st["config"]
        text = f"[b]运行状态[/b]  {'[ok]已连接[/]' if st['running'] else '[warn]未启动[/]'}"
        if st["pid"]:
            text += f"   PID={st['pid']}"
        text += f"\n[b]网络[/b]  {cfg['network_name']}   密钥={cfg['network_secret']}"
        node = st.get("node") or {}
        vip = node.get("ipv4_addr") or ("DHCP 自动分配" if cfg["dhcp"] else cfg["virtual_ipv4"])
        text += f"\n[b]虚拟 IP[/b]  {vip}"
        text += f"\n[b]中继[/b]  {'自动（HMCL 官方节点）' if cfg['auto_relay'] else ', '.join(cfg['relay_nodes']) or '无'}"
        if node:
            text += f"\n[b]本节点[/b]  {node.get('hostname', '?')} ({node.get('version', '?')})"
            text += "\n[b]组网方式[/b]  所有设备填相同的网络名+密钥，自动经中继互联（TCP/UDP/WG/QUIC 全协议）"
        self.query_one("#status", Static).update(text)

    def refresh_nodes(self) -> None:
        try:
            nodes = core.fetch_relay_nodes()
            self.query_one("#relays", Static).update("自动中继（HMCL 官方）：\n  " + "\n  ".join(nodes))
        except Exception as e:
            self.query_one("#relays", Static).update(f"自动中继获取失败：{e}")

    def on_button_pressed(self, ev: Button.Pressed) -> None:
        bid = ev.button.id
        if bid in ("b-start", "b-stop"):
            self.save_cfg()
            def run():
                ok, msg = core.start() if bid == "b-start" else core.stop()
                self.call_from_thread(self.log_msg, msg)
                self.call_from_thread(self.refresh_status)
            self.run_worker(run)
        elif bid == "b-nodes":
            self.run_worker(lambda: self.call_from_thread(self.refresh_nodes))
        elif bid == "b-peers":
            self.log_msg("--- 已连接节点 ---\n" + core.cli("peer") + "\n--- 路由 ---\n" + core.cli("route"))
        elif bid == "b-save":
            self.save_cfg()
            self.log_msg("配置已保存")
        elif bid == "b-account":
            u = account.current_user()
            self.log_msg(f"账号：{u or '未登录（离线免费模式）'}；官网登录接口已预留于 account.py")

    def save_cfg(self) -> None:
        cfg = core.NetworkConfig.load()
        cfg.network_name = self.query_one("#in-name", Input).value.strip() or "darling-net"
        cfg.network_secret = self.query_one("#in-secret", Input).value.strip() or "darling-free-net"
        cfg.save()


def main() -> None:
    DarlingNet().run()


if __name__ == "__main__":
    main()
