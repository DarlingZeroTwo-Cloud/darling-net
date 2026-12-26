#!/usr/bin/env bash
# darling-net Linux 一键安装
set -e
SITE='https://net.darling02.de5.net'
GH='https://gh.darling02.de5.net'
REPO='DarlingZeroTwo-Cloud/darling-net'
DIR="$HOME/opt/darling-net"
BIN="$HOME/.local/bin"
mkdir -p "$DIR/daemon" "$BIN" && cd "$DIR"

echo "==> 下载程序文件"
curl -fSL --retry 3 -o "$DIR/darling_net_ctl.py" "$SITE/raw/darling_net_ctl.py"
curl -fSL --retry 3 -o "$DIR/darling-net" "$SITE/raw/darling-net"
curl -fSL --retry 3 -o "$DIR/daemon/daemon.py" "$SITE/raw/daemon/daemon.py"
curl -fSL --retry 3 -o "$DIR/daemon/darling-net.service" "$SITE/raw/daemon/darling-net.service"
chmod +x "$DIR/darling-net"

echo "==> 下载核心引擎"
curl -fSL --retry 3 -o "$DIR/core.zip" "$GH/$REPO/releases/download/v1.0.0/engine-linux-x86_64.zip" || true
if [ -f "$DIR/core.zip" ] && unzip -tqq "$DIR/core.zip"; then
  unzip -oq "$DIR/core.zip" -d "$DIR"
else
  echo "    核心引擎下载失败，首次登录时会自动重试"
fi

echo "==> 安装命令到 $BIN"
ln -sf "$DIR/darling-net" "$BIN/darling-net"
case ":$PATH:" in *":$BIN:"*) ;; *) echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.bashrc" ;; esac

echo "==> 安装开机自启服务"
mkdir -p "$HOME/.config/systemd/user"
sed "s|/home/darling/opt/darling-net|$DIR|g" "$DIR/daemon/darling-net.service" > "$HOME/.config/systemd/user/darling-net.service"
systemctl --user daemon-reload
systemctl --user enable --now darling-net.service || true

echo "==> 完成。运行: darling-net login"
echo "    如果当前终端提示找不到命令，执行: source ~/.bashrc"
