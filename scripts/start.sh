#!/bin/bash
set -e

echo "========================================="
echo "百练赋 · 全量启动"
echo "========================================="

# 1. 启动 Chroma 向量数据库 (后台)
if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null 2>&1; then
    echo "[✓] Chroma 服务已运行 (localhost:8000)"
else
    echo "[...] 启动 Chroma 服务..."
    cd "$(dirname "$0")/.."
    chroma run --path ./chroma_db --port 8000 --host 0.0.0.0 &
    sleep 3
    if curl -s http://localhost:8000/api/v1/heartbeat > /dev/null 2>&1; then
        echo "[✓] Chroma 服务启动成功 (localhost:8000)"
    else
        echo "[!] Chroma 服务启动失败，请手动检查"
    fi
fi

# 2. 启动 Next.js 生产服务器
cd "$(dirname "$0")/.."
echo "[...] 启动 Next.js 服务..."
pnpm start --port 5000
