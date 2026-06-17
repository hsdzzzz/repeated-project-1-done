#!/bin/bash

# ========================================
# 音视频智能体 - 同步更新脚本
# ========================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置
PROJECT_DIR="./audio-video-agent"
SERVER_URL="${SERVER_URL:-http://localhost:5001}"
LAST_UPDATE_FILE=".last_update"
METADATA_FILE=".metadata.json"

# 打印函数
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查项目是否存在
check_project() {
    if [ ! -d "$PROJECT_DIR" ]; then
        print_error "项目目录不存在: $PROJECT_DIR"
        print_info "请先运行 ./deploy.sh 进行完整部署"
        exit 1
    fi
}

# 获取上次更新时间
get_last_update() {
    if [ -f "$LAST_UPDATE_FILE" ]; then
        cat "$LAST_UPDATE_FILE"
    else
        echo "0"
    fi
}

# 获取服务器元数据
get_server_metadata() {
    print_info "获取服务器元数据..."

    local metadata=$(curl -sf "${SERVER_URL}/api/export/code/metadata")
    echo "$metadata" > "$METADATA_FILE"

    print_success "元数据获取完成"
    echo "$metadata"
}

# 对比差异
check_updates() {
    print_info "检查更新..."

    local last_update=$(get_last_update)
    local server_metadata=$(get_server_metadata)

    local export_time=$(echo "$server_metadata" | python3 -c "import sys, json; print(json.load(sys.stdin)['export_time'])" 2>/dev/null || echo "")
    local export_timestamp=$(date -d "$export_time" +%s 2>/dev/null || echo "0")

    if [ "$export_timestamp" -gt "$last_update" ]; then
        print_info "发现新更新！"
        echo "  服务器时间: $export_time"
        echo "  本地更新: $last_update"
        return 0
    else
        print_info "已经是最新版本"
        return 1
    fi
}

# 执行更新
perform_update() {
    print_info "开始更新..."

    # 1. 下载最新代码
    local temp_file="/tmp/audio-video-agent-update.tar.gz"

    print_info "下载最新代码..."
    if ! curl -sf "${SERVER_URL}/api/export/code" -o "$temp_file"; then
        print_error "下载失败"
        exit 1
    fi

    # 2. 备份当前版本
    local backup_dir="./backup/$(date +%Y%m%d_%H%M%S)"
    print_info "备份当前版本到 $backup_dir"
    mkdir -p "$backup_dir"
    cp -r "$PROJECT_DIR" "$backup_dir/"

    # 3. 解压覆盖
    print_info "解压更新..."
    rm -rf "$PROJECT_DIR"
    mkdir -p "$PROJECT_DIR"

    if ! tar -xzf "$temp_file" -C "$PROJECT_DIR"; then
        print_error "解压失败，正在恢复备份..."
        cp -r "$backup_dir/audio-video-agent" "$PROJECT_DIR"
        rm -f "$temp_file"
        exit 1
    fi

    rm -f "$temp_file"

    # 4. 保存更新时间
    date +%s > "$LAST_UPDATE_FILE"

    print_success "更新完成"
}

# 重启服务
restart_service() {
    print_info "重启服务..."

    cd "$PROJECT_DIR"

    if [ -f ".pid" ]; then
        OLD_PID=$(cat .pid)
        if ps -p "$OLD_PID" > /dev/null 2>&1; then
            print_info "停止旧服务 (PID: $OLD_PID)"
            kill "$OLD_PID" 2>/dev/null || true
            sleep 2
        fi
    fi

    PORT=${PORT:-5001}
    bash scripts/http_run.sh -p "$PORT" > logs/server.log 2>&1 &
    NEW_PID=$!

    echo "$NEW_PID" > .pid

    sleep 3

    if ps -p "$NEW_PID" > /dev/null 2>&1; then
        print_success "服务重启成功 (PID: $NEW_PID)"
    else
        print_error "服务启动失败"
        exit 1
    fi
}

# 显示更新信息
show_update_info() {
    echo ""
    echo "========================================"
    echo "  更新完成！"
    echo "========================================"
    echo ""
    echo "更新时间: $(date)"
    echo "查看日志: tail -f $PROJECT_DIR/logs/server.log"
    echo ""
}

# 主流程
main() {
    echo ""
    echo "========================================"
    echo "  音视频智能体 - 同步更新"
    echo "========================================"
    echo ""

    check_project

    if check_updates; then
        perform_update
        restart_service
        show_update_info
        print_success "同步更新完成！"
    else
        print_info "无需更新"
    fi
}

# 运行主流程
main
