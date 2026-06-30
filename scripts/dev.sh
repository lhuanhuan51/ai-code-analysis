#!/bin/bash

# AI代码分析平台开发启动脚本

set -e

echo "🚀 启动AI代码分析平台开发模式..."

# 检查Node.js版本
NODE_VERSION=$(node -v)
echo "Node.js版本: $NODE_VERSION"

# 检查npm版本
NPM_VERSION=$(npm -v)
echo "npm版本: $NPM_VERSION"

# 安装依赖
echo "📦 安装依赖..."
npm install

# 检查环境变量文件
if [ ! -f .env ]; then
    echo "⚠️  未找到.env文件，从.env.example复制..."
    cp .env.example .env
    echo "✅ 已创建.env文件，请根据需要修改配置"
fi

# 启动开发服务器
echo "🎯 启动开发服务器..."
npm run start:dev