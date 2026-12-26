#!/usr/bin/env bash
# darling-net 启动器：通用虚拟组网（TCP/UDP 全协议）
set -e
cd "$(dirname "$0")"
unset ALL_PROXY all_proxy HTTP_PROXY http_proxy HTTPS_PROXY https_proxy FTP_PROXY ftp_proxy
export NO_PROXY="127.0.0.1,localhost,::1,0.0.0.0,.modelscope.cn"
export no_proxy="$NO_PROXY"
exec ~/opt/darling-local-ai/.venv/bin/python cli.py "${1:-tui}"
