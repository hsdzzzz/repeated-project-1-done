#!/bin/bash

# ========================================
# API 测试脚本
# ========================================

echo "========================================"
echo "  音视频智能体 API 测试"
echo "========================================"
echo ""

SERVER_URL="http://localhost:5001"

# 颜色
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

# 测试 1: 健康检查
echo "测试 1: 健康检查"
response=$(curl -sf "${SERVER_URL}/health")
if echo "$response" | grep -q "ok"; then
    echo -e "${GREEN}✓${NC} 健康检查通过"
else
    echo -e "${RED}✗${NC} 健康检查失败"
fi
echo ""

# 测试 2: 版本信息
echo "测试 2: 版本信息"
response=$(curl -sf "${SERVER_URL}/api/export/version")
if echo "$response" | grep -q "version"; then
    echo -e "${GREEN}✓${NC} 版本信息获取成功"
    echo "$response" | python3 -m json.tool 2>/dev/null | head -10
else
    echo -e "${RED}✗${NC} 版本信息获取失败"
fi
echo ""

# 测试 3: 元数据
echo "测试 3: 代码元数据"
response=$(curl -sf "${SERVER_URL}/api/export/code/metadata")
total_files=$(echo "$response" | python3 -c "import json, sys; print(json.load(sys.stdin)['total_files'])" 2>/dev/null)
if [ -n "$total_files" ]; then
    echo -e "${GREEN}✓${NC} 元数据获取成功 (文件数: $total_files)"
else
    echo -e "${RED}✗${NC} 元数据获取失败"
fi
echo ""

# 测试 4: 代码导出
echo "测试 4: 代码导出"
temp_file="/tmp/api_test.tar.gz"
if curl -sf "${SERVER_URL}/api/export/code" -o "$temp_file"; then
    if [ -f "$temp_file" ] && [ -s "$temp_file" ]; then
        size=$(ls -lh "$temp_file" | awk '{print $5}')
        echo -e "${GREEN}✓${NC} 代码导出成功 (大小: $size)"
        rm -f "$temp_file"
    else
        echo -e "${RED}✗${NC} 代码导出失败：文件为空"
    fi
else
    echo -e "${RED}✗${NC} 代码导出失败"
fi
echo ""

# 测试 5: Agent 运行
echo "测试 5: Agent 运行测试"
response=$(curl -sf -X POST "${SERVER_URL}/run" \
  -H "Content-Type: application/json" \
  -d '{"type":"query","session_id":"api_test","content":{"query":{"prompt":[{"type":"text","content":{"text":"测试"}}]}}}')
if echo "$response" | grep -q "messages"; then
    echo -e "${GREEN}✓${NC} Agent 运行正常"
else
    echo -e "${RED}✗${NC} Agent 运行失败"
fi
echo ""

echo "========================================"
echo "  测试完成"
echo "========================================"
