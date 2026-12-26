#!/usr/bin/env bash
# darling-net Android (Termux) 一键安装
set -e
SITE='https://net.darling02.de5.net'
DIR="$HOME/opt/darling-net"
BIN="$PREFIX/bin"
mkdir -p "$DIR" "$BIN" && cd "$DIR"

echo "==> 下载程序文件"
curl -fSL --retry 3 -o "$DIR/darling_net_ctl.py" "$SITE/raw/darling_net_ctl.py"
curl -fSL --retry 3 -o "$DIR/darling-net" "$SITE/raw/darling-net"
chmod +x "$DIR/darling-net"
ln -sf "$DIR/darling-net" "$BIN/darling-net"

echo "==> 下载核心引擎"
curl -fSL --retry 3 -o "$DIR/core.zip" "$SITE/raw/engine-android-aarch64.zip" || true
if [ -f "$DIR/core.zip" ] && unzip -tqq "$DIR/core.zip"; then
  unzip -oq "$DIR/core.zip" -d "$DIR"
else
  echo "    核心引擎下载失败，首次登录时会自动重试"
fi

echo "==> 完成。运行: darling-net login （需虚拟网卡权限）"
