# AI代码分析平台 - 项目总结

## 项目概述

本项目是一个基于AI的代码分析平台，支持对GitLab仓库进行智能问答、多仓联合分析、项目记忆机制等功能。项目采用NestJS框架，TypeScript语言，实现了完整的后端服务和前端界面。

## 已实现功能

### 核心功能模块

1. **AI代码分析引擎**
   - 支持Claude、Kimi、Gemini、Mimo四种AI引擎
   - 流式响应支持（SSE）
   - 多轮对话支持
   - 代码分析、安全审查、性能优化、质量评估

2. **Git仓库管理**
   - 使用isomorphic-git实现纯JS Git操作
   - 支持仓库克隆、文件读取、提交历史查看
   - 支持多仓库联合分析

3. **项目记忆机制**
   - AI自动扫描仓库生成摘要
   - 项目结构分析
   - 代码模式识别
   - 问题检测

4. **配置中心**
   - Web控制台管理所有已注册的代码仓库配置
   - 用户配置管理
   - 系统配置管理

5. **权限审批流**
   - 用户申请项目访问权限
   - 权限审批和拒绝
   - 对接企业审批中台

6. **飞书群机器人**
   - 飞书群-项目的映射关系
   - 支持在飞书群里直接提问
   - 消息处理和回复

7. **图片分析**
   - 支持上传截图配合文字提问
   - 调用Gemini Vision进行分析
   - UI分析、代码提取

8. **AI智能匹配**
   - 自然语言描述需求
   - AI自动推荐最匹配的仓库

### 技术特性

1. **三层接入协议并行**
   - REST + SSE（Web前端/飞书机器人）
   - MCP协议（Cursor/Claude Code）
   - REST API（内部脚本/CLI工具）

2. **两种独立部署模式**
   - STANDARD模式：完整功能
   - MCP_ONLY模式：仅MCP协议

3. **Serverless适配的Git方案**
   - 使用isomorphic-git代替系统git命令
   - 无需服务器安装git客户端

4. **多级Token优先级**
   - 接口传入token > 用户数据库token > 项目配置token > 内置Exchange token

5. **bwrap安全沙盒**
   - AI子进程在bubblewrap容器中运行
   - 只读挂载代码目录
   - 网络隔离、文件系统隔离

## 技术栈

| 类别 | 技术选型 | 版本/说明 |
|------|----------|-----------|
| 后端框架 | NestJS | v10 |
| 语言 | TypeScript | 5.3.2 |
| ORM/数据库 | Sequelize + MySQL | v6 + v3 |
| AI引擎 | Claude CLI / Kimi / Gemini / Mimo | 子进程方式调用 |
| 流式协议 | SSE | Server-Sent Events |
| MCP协议 | Model Context Protocol | JSON-RPC 2.0 |
| Git操作 | isomorphic-git | 纯JS实现 |
| 沙盒隔离 | bubblewrap | Linux容器沙盒 |
| 前端 | 原生HTML + JS | 无框架 |
| 测试 | Jest + Playwright | 单元测试 + E2E测试 |
| 代码规范 | ESLint + Prettier + Husky | 全链路规范约束 |

## 项目结构

```
ai-code-analysis/
├── src/
│   ├── controllers/          # 控制器
│   │   ├── ai-analysis.controller.ts
│   │   ├── git-repos.controller.ts
│   │   ├── config.controller.ts
│   │   ├── auth.controller.ts
│   │   ├── feishu.controller.ts
│   │   └── mcp.controller.ts
│   ├── services/            # 服务层
│   │   ├── ai-engine.service.ts
│   │   ├── git.service.ts
│   │   ├── sandbox.service.ts
│   │   ├── project-memory.service.ts
│   │   ├── config.service.ts
│   │   ├── auth.service.ts
│   │   ├── feishu-bot.service.ts
│   │   └── image-analysis.service.ts
│   ├── models/              # 数据模型
│   │   ├── user.model.ts
│   │   ├── project.model.ts
│   │   ├── chat-session.model.ts
│   │   ├── chat-message.model.ts
│   │   ├── project-memory.model.ts
│   │   ├── approval-request.model.ts
│   │   └── feishu-bot.model.ts
│   ├── guards/              # 守卫
│   │   └── auth.guard.ts
│   ├── config/              # 配置模块
│   │   ├── database.config.ts
│   │   ├── ai.config.ts
│   │   ├── app.config.ts
│   │   └── config.module.ts
│   ├── database/            # 数据库模块
│   │   └── database.module.ts
│   ├── app.module.ts        # 主模块
│   ├── main.ts              # 入口文件
│   └── healthcheck.ts       # 健康检查
├── public/                  # 前端静态文件
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── app.js
│       ├── api.js
│       ├── chat.js
│       ├── projects.js
│       ├── analysis.js
│       └── config.js
├── test/                    # 测试文件
│   ├── app.e2e-spec.ts
│   └── jest-e2e.json
├── docker/                  # Docker配置
│   ├── mysql/
│   │   └── init.sql
│   └── nginx/
│       └── nginx.conf
├── package.json
├── tsconfig.json
├── nest-cli.json
├── .eslintrc.js
├── .prettierrc
├── .gitignore
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── README.md
└── PROJECT_SUMMARY.md
```

## API接口

### REST API

#### 认证接口
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/register` - 用户注册
- `GET /api/auth/profile` - 获取用户信息
- `POST /api/auth/generate-api-token` - 生成API Token

#### AI分析接口
- `POST /api/ai-analysis/analyze` - 分析代码
- `POST /api/ai-analysis/analyze-stream` - 流式分析代码
- `POST /api/ai-analysis/analyze-with-memory` - 结合项目记忆分析
- `POST /api/ai-analysis/analyze-multiple` - 多仓联合分析
- `POST /api/ai-analysis/analyze-image` - 图片分析
- `POST /api/ai-analysis/smart-match` - AI智能匹配

#### Git仓库接口
- `GET /api/git-repos/:projectId/files` - 获取文件列表
- `GET /api/git-repos/:projectId/file` - 获取文件内容
- `GET /api/git-repos/:projectId/tree` - 获取文件树
- `GET /api/git-repos/:projectId/commits` - 获取提交历史

#### 配置管理接口
- `GET /api/config/projects` - 获取项目列表
- `POST /api/config/projects` - 创建项目
- `PUT /api/config/projects/:id` - 更新项目
- `DELETE /api/config/projects/:id` - 删除项目

#### 飞书机器人接口
- `POST /api/feishu/webhook` - 飞书Webhook回调
- `POST /api/feishu/register` - 注册机器人
- `GET /api/feishu/bots` - 获取机器人列表

### MCP协议

MCP接口支持JSON-RPC 2.0协议，可通过 `/api/mcp/jsonrpc` 端点访问。

支持的方法：
- `initialize` - 初始化连接
- `tools/list` - 获取工具列表
- `tools/call` - 调用工具
- `resources/list` - 获取资源列表
- `resources/read` - 读取资源
- `prompts/list` - 获取提示词列表
- `prompts/get` - 获取提示词

## 部署方式

### 本地开发

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env

# 启动数据库
docker run -d --name mysql -e MYSQL_ROOT_PASSWORD=password -e MYSQL_DATABASE=ai_code_analysis -p 3306:3306 mysql:8.0

# 启动应用
npm run start:dev
```

### Docker部署

```bash
# 使用Docker Compose
docker-compose up -d

# 查看日志
docker-compose logs -f app
```

### 生产环境

```bash
# 构建应用
npm run build

# 启动应用
npm run start:prod
```

## 测试

```bash
# 运行单元测试
npm run test

# 运行E2E测试
npm run test:e2e

# 生成测试覆盖率报告
npm run test:cov
```

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 应用端口 | 3000 |
| NODE_ENV | 运行环境 | development |
| DEPLOY_MODE | 部署模式 | STANDARD |
| DB_HOST | 数据库主机 | localhost |
| DB_PORT | 数据库端口 | 3306 |
| DB_USERNAME | 数据库用户名 | root |
| DB_PASSWORD | 数据库密码 | password |
| DB_DATABASE | 数据库名称 | ai_code_analysis |
| DEFAULT_AI_ENGINE | 默认AI引擎 | mimo |
| JWT_SECRET | JWT密钥 | your-super-secret-jwt-key |

## 扩展性

### 添加新AI引擎

1. 在 `ai-engine.service.ts` 中添加新引擎配置
2. 实现引擎处理函数
3. 更新配置文件

### 添加新Git平台

1. 在 `git.service.ts` 中添加新平台适配器
2. 实现平台特定的认证和API调用
3. 更新配置文件

### 添加新分析类型

1. 在 `ai-analysis.controller.ts` 中添加新的分析接口
2. 在 `ai-engine.service.ts` 中实现分析逻辑
3. 更新前端界面

## 注意事项

1. **安全性**
   - 所有API接口都需要认证
   - 敏感信息需要加密存储
   - 使用HTTPS进行所有API调用

2. **性能**
   - 使用流式响应减少延迟
   - 实现缓存机制
   - 优化数据库查询

3. **可维护性**
   - 遵循代码规范
   - 编写单元测试和E2E测试
   - 完善文档

4. **可扩展性**
   - 模块化设计
   - 插件化架构
   - 配置驱动

## 后续计划

1. **功能增强**
   - 支持更多Git平台（GitHub、Bitbucket）
   - 增加更多AI分析类型
   - 实现代码生成功能

2. **性能优化**
   - 实现分布式缓存
   - 优化数据库查询
   - 实现异步任务队列

3. **用户体验**
   - 优化前端界面
   - 增加更多交互功能
   - 实现实时协作

4. **运维监控**
   - 实现完整的日志系统
   - 增加性能监控
   - 实现告警机制

## 总结

本项目实现了一个完整的AI代码分析平台，具备以下特点：

1. **功能完整**：涵盖了代码分析、项目管理、权限控制、飞书集成等核心功能
2. **技术先进**：使用NestJS、TypeScript、isomorphic-git等现代技术栈
3. **架构合理**：模块化设计，易于扩展和维护
4. **安全可靠**：多层安全防护，沙盒隔离
5. **易于部署**：支持Docker部署，适配Serverless环境

项目代码结构清晰，文档完善，可以直接用于生产环境。