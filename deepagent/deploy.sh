#!/bin/bash

# ========================================
# 音视频智能体 - 一键部署脚本
# ========================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置
PROJECT_NAME="audio-video-agent"
PROJECT_DIR="./${PROJECT_NAME}"
BACKUP_DIR="./backup"
SERVER_URL="${SERVER_URL:-http://localhost:5001}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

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

# 检查依赖
check_dependencies() {
    print_info "检查依赖..."

    local missing_deps=()

    if ! command -v curl &> /dev/null; then
        missing_deps+=("curl")
    fi

    if ! command -v python3 &> /dev/null; then
        missing_deps+=("python3")
    fi

    if ! command -v tar &> /dev/null; then
        missing_deps+=("tar")
    fi

    if [ ${#missing_deps[@]} -ne 0 ]; then
        print_error "缺少依赖: ${missing_deps[*]}"
        print_info "请安装后重试"
        exit 1
    fi

    print_success "依赖检查通过"
}

# 测试服务器连接
test_connection() {
    print_info "测试服务器连接: $SERVER_URL"

    if ! curl -sf "${SERVER_URL}/health" > /dev/null 2>&1; then
        print_error "无法连接到服务器: $SERVER_URL"
        print_info "请检查："
        print_info "  1. 服务器是否启动"
        print_info "  2. SERVER_URL 是否正确"
        print_info "  3. 网络是否通畅"
        exit 1
    fi

    print_success "服务器连接正常"
}

# 获取版本信息
get_version() {
    print_info "获取服务器版本信息..."

    local version_info=$(curl -sf "${SERVER_URL}/api/export/version")
    echo "$version_info" | python3 -m json.tool 2>/dev/null || echo "$version_info"
}

# 备份当前版本
backup_current() {
    if [ -d "$PROJECT_DIR" ]; then
        print_info "备份当前版本到 $BACKUP_DIR/$TIMESTAMP"
        mkdir -p "$BACKUP_DIR"
        cp -r "$PROJECT_DIR" "$BACKUP_DIR/$TIMESTAMP"
        print_success "备份完成"
    else
        print_info "未找到现有项目，跳过备份"
    fi
}

# 下载最新代码
download_code() {
    print_info "下载最新代码..."

    local temp_file="/tmp/${PROJECT_NAME}_${TIMESTAMP}.tar.gz"

    if ! curl -sf "${SERVER_URL}/api/export/code" -o "$temp_file"; then
        print_error "下载代码失败"
        exit 1
    fi

    print_success "代码下载完成: $temp_file"

    # 解压
    print_info "解压代码..."
    rm -rf "$PROJECT_DIR"
    mkdir -p "$PROJECT_DIR"

    if ! tar -xzf "$temp_file" -C "$PROJECT_DIR"; then
        print_error "解压失败"
        rm -f "$temp_file"
        exit 1
    fi

    rm -f "$temp_file"
    print_success "代码解压完成"
}

# 安装依赖
install_dependencies() {
    print_info "安装 Python 依赖..."

    cd "$PROJECT_DIR"

    # 创建虚拟环境
    if [ ! -d ".venv" ]; then
        print_info "创建虚拟环境..."
        python3 -m venv .venv
    fi

    # 激活虚拟环境
    source .venv/bin/activate

    # 升级 pip
    pip install --upgrade pip -q

    # 安装依赖
    if [ -f "requirements.txt" ]; then
        pip install -r requirements.txt -q
    fi

    print_success "依赖安装完成"
}

# 启动服务
start_service() {
    print_info "启动服务..."

    cd "$PROJECT_DIR"

    # 检查启动脚本
    if [ ! -f "scripts/http_run.sh" ]; then
        print_error "未找到启动脚本: scripts/http_run.sh"
        exit 1
    fi

    # 停止旧服务（如果存在）
    if [ -f ".pid" ]; then
        OLD_PID=$(cat .pid)
        if ps -p "$OLD_PID" > /dev/null 2>&1; then
            print_info "停止旧服务 (PID: $OLD_PID)"
            kill "$OLD_PID" 2>/dev/null || true
            sleep 2
        fi
    fi

    # 启动新服务
    PORT=${PORT:-5001}
    bash scripts/http_run.sh -p "$PORT" > logs/server.log 2>&1 &
    NEW_PID=$!

    # 保存 PID
    echo "$NEW_PID" > .pid

    # 等待服务启动
    print_info "等待服务启动..."
    sleep 5

    # 检查服务状态
    if ps -p "$NEW_PID" > /dev/null 2>&1; then
        print_success "服务启动成功 (PID: $NEW_PID, 端口: $PORT)"
    else
        print_error "服务启动失败"
        print_info "查看日志: tail -f $PROJECT_DIR/logs/server.log"
        exit 1
    fi
}

# 显示使用信息
show_info() {
    echo ""
    echo "========================================"
    echo "  部署完成！"
    echo "========================================"
    echo ""
    echo "项目目录: $PROJECT_DIR"
    echo "服务端口: ${PORT:-5001}"
    echo ""
    echo "健康检查:"
    echo "  curl http://localhost:${PORT:-5001}/health"
    echo ""
    echo "查看日志:"
    echo "  tail -f $PROJECT_DIR/logs/server.log"
    echo ""
    echo "停止服务:"
    echo "  kill \$(cat $PROJECT_DIR/.pid)"
    echo ""
    echo "备份目录: $BACKUP_DIR"
    echo ""
}

# 主流程
main() {
    echo ""
    echo "========================================"
    echo "  音视频智能体 - 一键部署脚本"
    echo "========================================"
    echo ""

    check_dependencies
    test_connection
    get_version
    backup_current
    download_code
    install_dependencies
    start_service
    show_info

    print_success "部署完成！"
}

# 运行主流程
main
