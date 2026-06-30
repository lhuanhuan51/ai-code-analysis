# AI代码分析平台

一个基于AI的代码分析平台，支持对GitLab仓库进行智能问答、多仓联合分析、项目记忆机制等功能。

## 功能特性

### 核心功能
- **AI代码分析**: 支持Claude、Kimi、Gemini、Mimo等多种AI引擎
- **多仓联合分析**: 一次提问可同时分析多个仓库
- **项目记忆机制**: AI自动扫描仓库生成摘要，提升后续问答质量
- **配置中心**: Web控制台管理所有已注册的代码仓库配置
- **权限审批流**: 用户申请项目访问权限，对接企业审批中台
- **飞书群机器人**: 飞书群-项目的映射关系，支持在飞书群里直接提问
- **图片分析**: 支持上传截图配合文字提问（调用Gemini Vision）
- **AI智能匹配**: 自然语言描述需求，AI自动推荐最匹配的仓库

### 技术特性
- **三层接入协议**: REST + SSE、MCP、REST API三种协议并行
- **两种部署模式**: STANDARD / MCP_ONLY 模式切换
- **Serverless适配**: 使用isomorphic-git，无需git客户端
- **多级Token优先级**: 接口传入 > 用户数据库 > 项目配置 > 内置Exchange token
- **安全沙盒**: bubblewrap容器隔离，防止AI越权访问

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

## 快速开始

### 环境要求
- Node.js >= 18.0.0（推荐 20 LTS）
- npm >= 8.0.0
- Claude CLI（主要 AI 引擎）
- Docker（可选，用于数据库）

### 安装 Claude CLI

```bash
# 安装 Claude Code
npm install -g @anthropic-ai/claude-code

# 验证安装
claude --version

# 认证（二选一）
# 方式一：使用 Claude Pro/Max 账号
claude login

# 方式二：使用 API Key
export ANTHROPIC_API_KEY="sk-ant-api03-你的key"
```

### 本地开发

1. **克隆项目**
```bash
git clone <repository-url>
cd ai-code-analysis
```

2. **安装依赖**
```bash
npm install
```

3. **配置环境变量**
```bash
cp .env.example .env
# 编辑 .env 文件，配置数据库、AI引擎等参数
```

4. **启动应用**
```bash
# 开发模式
npm run start:dev

# 生产模式
npm run build
npm run start:prod
```

5. **访问应用**
- Web 界面: http://localhost:3000
- API文档: http://localhost:3000/api
- 健康检查: http://localhost:3000/health

### Docker部署

1. **使用Docker Compose**
```bash
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f app

# 停止服务
docker-compose down
```

2. **单独构建镜像**
```bash
# 构建镜像
docker build -t ai-code-analysis .

# 运行容器
docker run -d -p 3000:3000 --name ai-code-analysis ai-code-analysis
```

## API文档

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
- `GET /api/git-repos/:projectId/diff` - 获取文件差异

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

### AI引擎配置

#### Claude CLI配置（推荐）
```env
# 启用 Claude CLI 引擎
CLAUDE_ENABLED=true

# API Key（可选，也可通过 claude login 认证）
CLAUDE_API_KEY=your-anthropic-api-key
```

**注意**：Claude CLI 通过子进程方式调用，会自动读取项目目录中的文件进行分析，无需手动传递代码内容。

#### Kimi配置
```env
KIMI_ENABLED=false
KIMI_API_KEY=your-kimi-api-key
KIMI_MODEL=moonshot-v1-8k
KIMI_MAX_TOKENS=4096
```

#### Gemini配置
```env
GEMINI_ENABLED=false
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-pro
GEMINI_VISION_ENABLED=true
```

## 开发指南

### 项目结构
```
ai-code-analysis/
├── src/
│   ├── controllers/          # 控制器
│   ├── services/            # 服务层
│   ├── models/              # 数据模型
│   ├── middleware/          # 中间件
│   ├── guards/              # 守卫
│   ├── interceptors/        # 拦截器
│   ├── pipes/               # 管道
│   ├── decorators/          # 装饰器
│   ├── interfaces/          # 接口定义
│   ├── utils/               # 工具函数
│   ├── config/              # 配置模块
│   ├── database/            # 数据库模块
│   └── main.ts              # 入口文件
├── test/                    # 测试文件
├── public/                  # 前端静态文件
├── config/                  # 配置文件
├── docker/                  # Docker配置
├── scripts/                 # 脚本文件
├── package.json
├── tsconfig.json
├── nest-cli.json
├── .eslintrc.js
├── .prettierrc
└── README.md
```

### 添加新功能

1. **创建模型**
```typescript
// src/models/new-model.model.ts
import { Table, Column, Model, DataType } from 'sequelize-typescript';

@Table({ tableName: 'new_model' })
export class NewModel extends Model {
  @Column({ type: DataType.INTEGER, primaryKey: true, autoIncrement: true })
  id: number;

  // 其他字段...
}
```

2. **创建服务**
```typescript
// src/services/new-service.service.ts
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { NewModel } from '../models/new-model.model';

@Injectable()
export class NewService {
  constructor(
    @InjectModel(NewModel)
    private newModel: typeof NewModel,
  ) {}

  // 服务方法...
}
```

3. **创建控制器**
```typescript
// src/controllers/new-controller.controller.ts
import { Controller, Get, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { NewService } from '../services/new-service.service';

@ApiTags('new-feature')
@Controller('new-feature')
export class NewController {
  constructor(private readonly newService: NewService) {}

  // 控制器方法...
}
```

4. **注册模块**
在 `app.module.ts` 中注册新的控制器和服务。

### 测试

```bash
# 运行单元测试
npm run test

# 运行E2E测试
npm run test:e2e

# 生成测试覆盖率报告
npm run test:cov
```

### 代码规范

```bash
# 检查代码规范
npm run lint

# 格式化代码
npm run format

# 提交代码（自动检查规范）
npm run commit
```

## 部署指南

### 生产环境配置

1. **环境变量**
```bash
# .env.production
NODE_ENV=production
DEPLOY_MODE=STANDARD
DB_HOST=your-db-host
DB_PASSWORD=your-secure-password
JWT_SECRET=your-super-secret-jwt-key
CLAUDE_API_KEY=your-claude-api-key
```

2. **构建应用**
```bash
npm run build
```

3. **启动应用**
```bash
npm run start:prod
```

### Serverless部署

1. **配置环境变量**
```bash
DEPLOY_MODE=STANDARD
# 或者
DEPLOY_MODE=MCP_ONLY
```

2. **部署到云函数**
参考各云服务商的部署文档。

### 高可用部署

1. **使用PM2**
```bash
npm install -g pm2
pm2 start dist/main.js --name ai-code-analysis
pm2 save
pm2 startup
```

2. **使用Docker Swarm**
```bash
docker swarm init
docker stack deploy -c docker-compose.yml ai-code-analysis
```

## 监控和日志

### 健康检查
```bash
curl http://localhost:3000/health
```

### 日志查看
```bash
# 查看应用日志
tail -f logs/app.log

# 查看错误日志
tail -f logs/error.log

# 使用PM2查看日志
pm2 logs ai-code-analysis
```

### 性能监控
- 接口响应时间
- 数据库连接池状态
- AI引擎调用延迟
- 内存和CPU使用率

## 常见问题

### Q: Claude CLI 安装后找不到命令？

检查 npm 全局路径是否在系统 PATH 中：
```bash
npm config get prefix
export PATH="$(npm config get prefix)/bin:$PATH"
```

### Q: Claude CLI 认证失败？

1. 检查 API Key 是否正确
2. 检查网络是否能访问 `api.anthropic.com`
3. 尝试使用 `claude login` 重新认证

### Q: 如何切换AI引擎？
A: 在 `.env` 文件中设置 `DEFAULT_AI_ENGINE`：
```bash
DEFAULT_AI_ENGINE=claude   # 使用 Claude CLI（推荐）
DEFAULT_AI_ENGINE=mimo     # 使用 Mimo
DEFAULT_AI_ENGINE=gemini   # 使用 Gemini
```

### Q: GitHub仓库克隆超时？

1. **配置代理**：在 `.env` 文件中设置代理：
```bash
HTTPS_PROXY=http://127.0.0.1:7890
HTTP_PROXY=http://127.0.0.1:7890
```

2. **使用镜像源**：系统会自动尝试以下GitHub镜像源进行回退：
   - `https://ghproxy.com/`
   - `https://mirror.ghproxy.com/`
   - `https://gitclone.com/github.com/`
   - `https://gh-proxy.com/`

3. **增加超时时间**：默认超时为60秒，可在 `git.service.ts` 中调整。

### Q: 如何启用图片分析？
A: 配置Gemini API密钥，并设置 `GEMINI_VISION_ENABLED=true`。

### Q: 如何配置飞书机器人？
A: 在飞书开放平台创建应用，获取App ID和App Secret，配置到 `.env` 文件中。

### Q: 如何扩展AI分析能力？
A: 在 `ai-engine.service.ts` 中添加新的AI引擎支持。

## 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

## 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件

## 联系方式

- 项目主页: [GitHub](https://github.com/your-username/ai-code-analysis)
- 问题反馈: [Issues](https://github.com/your-username/ai-code-analysis/issues)
- 邮箱: your-email@example.com

## 致谢

感谢以下开源项目：
- [NestJS](https://nestjs.com/)
- [Sequelize](https://sequelize.org/)
- [isomorphic-git](https://isomorphic-git.org/)
- [LangChain](https://langchain.com/)