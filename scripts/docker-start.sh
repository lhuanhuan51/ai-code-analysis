#!/bin/bash

# AI代码分析平台Docker启动脚本

set -e

echo "🚀 启动AI代码分析平台Docker环境..."

# 检查Docker是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker未安装，请先安装Docker"
    exit 1
fi

# 检查Docker Compose是否安装
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose未安装，请先安装Docker Compose"
    exit 1
fi

# 检查环境变量文件
if [ ! -f .env ]; then
    echo "⚠️  未找到.env文件，从.env.example复制..."
    cp .env.example .env
    echo "✅ 已创建.env文件，请根据需要修改配置"
fi

# 启动Docker服务
echo "🐳 启动Docker服务..."
docker-compose up -d

# 等待服务启动
echo "⏳ 等待服务启动..."
sleep 10

# 检查服务状态
echo "📊 检查服务状态..."
docker-compose ps

echo "✅ AI代码分析平台已启动"
echo "📚 API文档: http://localhost:3000/api"
echo "🔗 健康检查: http://localhost:3000/health"

# 显示日志
echo "📝 显示应用日志..."
docker-compose logs -f app