#!/bin/bash

set -e

app_env=${1:-development}
PORT=${PORT:-3000}
DEV_PORT=${DEV_PORT:-5173}

install_dependencies() {
    if [ ! -d "node_modules" ] ; then
        echo "正在安装前端依赖..."
        npm install
        echo "前端依赖安装完成"
    fi
}

# 开发环境命令
dev_commands() {
    echo "正在启动 Vite 开发环境..."
    npm run dev -- --host 0.0.0.0 --port "$DEV_PORT"
}

# 生产环境命令
prod_commands() {
    echo "正在构建并预览生产环境..."
    npm run build
    npm run preview -- --host 0.0.0.0 --port "$PORT"
}

install_dependencies

# 检查环境变量以确定运行环境
if [ "$app_env" = "production" ] || [ "$app_env" = "prod" ] ; then
    echo "已选择生产环境"
    prod_commands
else
    echo "已选择开发环境"
    dev_commands
fi
