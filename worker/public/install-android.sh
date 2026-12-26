#!/usr/bin/env bash
# darling-net Android (Termux) 安装脚本
set -e
GH='https://gh.darling02.de5.net'
REPO='DarlingZeroTwo-Cloud/darling-net'
DIR="$HOME/opt/darling-net"
mkdir -p "$DIR" && cd "$DIR"
echo "==> 下载核心程序"
curl -fSL --retry 3 -o core.zip "$GH/$REPO/releases/latest/download/engine-android-aarch64.zip" || true
if [ -f core.zip ]; then unzip -oq core.zip; fi
curl -fSL --retry 3 -o darling_net_ctl.py "$GH/raw/$REPO/main/darling_net_ctl.py"
curl -fSL --retry 3 -o darling-net "$GH/raw/$REPO/main/darling-net"
chmod +x darling-net
echo "==> 运行: darling-net login   （需虚拟网卡权限）"
