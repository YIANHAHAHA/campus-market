#!/bin/bash
# release.sh —— 服务器端发布脚本，放在 /srv/campus-market/release.sh
#
# 用法：
#   bash /srv/campus-market/release.sh            只发前端
#   bash /srv/campus-market/release.sh --api      发前端 + 重启后端（改了 Python）
#   bash /srv/campus-market/release.sh --pip      发前端 + 装依赖 + 重启后端（改了 requirements.txt）
#   bash /srv/campus-market/release.sh --rollback 回滚到上一个版本
#
# 前置：本地已执行 release.ps1，压缩包位于 /tmp/campus-market.tar.gz

set -euo pipefail

ROOT=/srv/campus-market
WEB=/var/www/campus-market
BAK=/var/www/campus-market.prev
PKG=/tmp/campus-market.tar.gz
UNIT=campus-market-api
PORT=8010
RESTART=0
PIP=0
ROLLBACK=0

for a in "$@"; do
    case "$a" in
        --api)      RESTART=1 ;;
        --pip)      PIP=1; RESTART=1 ;;
        --rollback) ROLLBACK=1 ;;
        -h|--help)  sed -n '3,10p' "$0"; exit 0 ;;
        *)          echo "未知参数：$a"; exit 1 ;;
    esac
done

step() { printf '\n\033[1;36m== %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m!! %s\033[0m\n' "$*" >&2; exit 1; }

# ---------- 回滚 ----------
if [ "$ROLLBACK" = 1 ]; then
    [ -d "$BAK" ] || die "没有可回滚的备份 $BAK"
    step "回滚：$BAK -> $WEB"
    rm -rf "$WEB"/*
    cp -a "$BAK/." "$WEB"/
    chown -R www-data:www-data "$WEB"
    chmod -R 755 "$WEB"
    ls -1 "$WEB/assets"
    curl -s -o /dev/null -w "   首页 %{http_code}\n" localhost/
    echo "   已回滚，浏览器请 Ctrl+F5 强刷。"
    exit 0
fi

# ---------- 发布 ----------
[ -f "$PKG" ] || die "找不到 $PKG，请先在本地执行 deploy/release.ps1 上传"

step "1/5 校验压缩包"
sha256sum "$PKG"
tar -tzf "$PKG" >/dev/null 2>&1 || die "压缩包损坏，请重新上传"

step "2/5 解压到 $ROOT"
cd "$ROOT"
rm -rf "$ROOT/campus-market-frontend/dist"
tar -xzf "$PKG"
rm -f "$PKG"
[ -f "$ROOT/campus-market-frontend/dist/index.html" ] || die "解压后缺少 dist/index.html"

step "3/5 备份当前站点到 $BAK"
rm -rf "$BAK"
if [ -d "$WEB" ]; then cp -a "$WEB" "$BAK"; du -sh "$BAK"; else echo "   （站点原本为空，跳过备份）"; fi

step "4/5 发布前端到 $WEB"
mkdir -p "$WEB"
if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "$ROOT/campus-market-frontend/dist/" "$WEB/"
    echo "   方式：rsync --delete"
else
    rm -rf "$WEB"/*
    cp -r "$ROOT/campus-market-frontend/dist/." "$WEB/"
    echo "   方式：rm + cp（rsync 未安装）"
fi
chown -R www-data:www-data "$WEB"
chmod -R 755 "$WEB"
echo "   index.html : $(stat -c '%y' "$WEB/index.html")"
echo "   assets     :"; ls -1 "$WEB/assets" | sed 's/^/     /'
echo "   商品图     : $(find "$WEB/images/items" -type f 2>/dev/null | wc -l || true) 个文件"

step "5/5 后端"
if [ "$PIP" = 1 ]; then
    echo "   安装 Python 依赖 ..."
    cd "$ROOT/backend"
    .venv/bin/pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple -q
fi
if [ "$RESTART" = 1 ]; then
    systemctl restart "$UNIT"
    sleep 3
    printf "   服务状态："; systemctl is-active "$UNIT" || true
    printf "   /health  ："; curl -s "localhost:$PORT/health" || true; echo
else
    echo "   未加 --api/--pip，跳过重启"
fi

step "自检"
curl -s -o /dev/null -w "   首页       %{http_code}\n" localhost/ || true
curl -s -o /dev/null -w "   分类接口   %{http_code}\n" localhost/api/v1/categories || true
printf "   首页引用   "; curl -s localhost/ | grep -o 'assets/index-[^"]*\.js' || echo "(未找到)"
echo
echo "   发布完成。浏览器请按 Ctrl+F5 强刷。"
echo "   回滚命令：bash $ROOT/release.sh --rollback"
