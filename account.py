#!/usr/bin/env python3
"""darling-net 账号 / 官网对接预留层。

当前为离线免费模式（Stub），后续接入官网时只需实现以下四个函数，
TUI 与 core.py 无需改动：
  - login(username, password) -> dict
  - logout() -> dict
  - current_user() -> dict | None
  - fetch_portal_networks() -> list[dict]
"""
from __future__ import annotations

import json
from pathlib import Path

SESSION_FILE = Path(__file__).resolve().parent / "session.json"


def current_user() -> dict | None:
    try:
        return json.loads(SESSION_FILE.read_text())
    except Exception:
        return None


def login(username: str, password: str) -> dict:
    return {"ok": False, "message": "官网账号登录尚未启用（当前为离线免费模式）"}


def logout() -> dict:
    SESSION_FILE.unlink(missing_ok=True)
    return {"ok": True, "message": "已退出"}


def fetch_portal_networks() -> list[dict]:
    """从官网拉取用户的组网列表（预留）。"""
    return []
