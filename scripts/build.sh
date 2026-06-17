#!/bin/bash
set -e

echo "Building production version..."

# 安装依赖并构建
pnpm install
pnpm run build

echo "Build completed successfully!"
