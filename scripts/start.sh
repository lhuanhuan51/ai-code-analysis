#!/bin/bash

# AI代码分析平台启动脚本

set -e

echo "🚀 启动AI代码分析平台..."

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

# 构建项目
echo "🔨 构建项目..."
npm run build

# 启动应用
echo "🎯 启动应用..."
npm run start:prod