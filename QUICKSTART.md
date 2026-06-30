# AI代码分析平台 - 快速启动指南

## 前置要求

- Node.js >= 18.0.0
- npm >= 8.0.0
- MySQL >= 8.0 (可选，使用Docker可跳过)
- Docker (可选)
- Claude CLI (用于Claude引擎，安装: `npm install -g @anthropic-ai/claude-code`)

## 快速开始

### 方式一：本地开发

1. **克隆项目**
```bash
cd ai-code-analysis
```

2. **运行开发脚本**
```bash
./scripts/dev.sh
```

3. **访问应用**
- API文档: http://localhost:3000/api
- 健康检查: http://localhost:3000/health

### 方式二：Docker部署

1. **运行Docker启动脚本**
```bash
./scripts/docker-start.sh
```

2. **访问应用**
- API文档: http://localhost:3000/api
- 健康检查: http://localhost:3000/health

### 方式三：手动启动

1. **安装依赖**
```bash
npm install
```

2. **配置环境变量**
```bash
cp .env.example .env
# 编辑.env文件，配置数据库和AI引擎参数
```

3. **启动数据库**
```bash
docker run -d --name mysql \
  -e MYSQL_ROOT_PASSWORD=password \
  -e MYSQL_DATABASE=ai_code_analysis \
  -p 3306:3306 \
  mysql:8.0
```

4. **构建并启动**
```bash
npm run build
npm run start:prod
```

## 配置说明

### AI引擎配置

在 `.env` 文件中配置AI引擎：

```bash
# 默认AI引擎
DEFAULT_AI_ENGINE=claude

# Claude配置 (Claude CLI命令行工具)
CLAUDE_ENABLED=true
CLAUDE_API_KEY=your-claude-api-key  # 或通过 `claude login` 认证

# Kimi配置
KIMI_ENABLED=false
KIMI_API_KEY=your-kimi-api-key

# Gemini配置
GEMINI_ENABLED=false
GEMINI_API_KEY=your-gemini-api-key
GEMINI_VISION_ENABLED=true
```

**Claude CLI 安装和配置**：
1. 安装 Claude CLI: `npm install -g @anthropic-ai/claude-code`
2. 认证方式（二选一）：
   - 交互式登录: `claude login`
   - 设置环境变量: `ANTHROPIC_API_KEY=your-api-key`
3. 验证安装: `claude --version`

### 数据库配置

```bash
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=password
DB_DATABASE=ai_code_analysis
```

### 安全配置

```bash
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=24h
```

## 功能测试

### 1. 测试AI分析

```bash
# 使用curl测试AI分析接口
curl -X POST http://localhost:3000/api/ai-analysis/analyze \
  -H "Content-Type: application/json" \
  -d '{"prompt": "分析这段代码的功能", "engine": "mimo"}'
```

### 2. 测试MCP协议

```bash
# 测试MCP初始化
curl -X POST http://localhost:3000/api/mcp/jsonrpc \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}'
```

### 3. 测试项目管理

```bash
# 获取项目列表
curl http://localhost:3000/api/config/projects

# 创建新项目
curl -X POST http://localhost:3000/api/config/projects \
  -H "Content-Type: application/json" \
  -d '{"name": "测试项目", "repositoryUrl": "https://gitlab.com/example/repo.git"}'
```

## 常见问题

### Q: 数据库连接失败怎么办？

A: 检查以下几点：
1. MySQL服务是否启动
2. 数据库配置是否正确
3. 数据库用户是否有权限

### Q: AI分析不工作怎么办？

A: 检查以下几点：
1. AI引擎API密钥是否配置
2. 网络连接是否正常
3. AI引擎是否启用

### Q: 如何切换AI引擎？

A: 在 `.env` 文件中修改 `DEFAULT_AI_ENGINE` 配置，可选值：`claude`、`kimi`、`gemini`、`mimo`

### Q: Claude CLI 安装后如何配置？

A: 1. 安装 Claude CLI: `npm install -g @anthropic-ai/claude-code`
   2. 认证方式（二选一）：
      - 交互式登录: `claude login` (推荐)
      - 设置环境变量: `ANTHROPIC_API_KEY=your-api-key`
   3. 验证安装: `claude --version`

### Q: Claude CLI 提示 "command not found" 怎么办？

A: 1. 确保已全局安装: `npm install -g @anthropic-ai/claude-code`
   2. 检查 npm 全局路径: `npm root -g`
   3. 将 npm 全局路径添加到 PATH: `export PATH="$(npm root -g)/../bin:$PATH"`

### Q: 如何启用图片分析？

A: 配置Gemini API密钥，并设置 `GEMINI_VISION_ENABLED=true`

### Q: 如何配置飞书机器人？

A: 在飞书开放平台创建应用，获取App ID和App Secret，配置到 `.env` 文件中

## 开发指南

### 项目结构

```
ai-code-analysis/
├── src/                    # 源代码
│   ├── controllers/       # 控制器
│   ├── services/          # 服务层
│   ├── models/            # 数据模型
│   └── ...
├── public/                # 前端静态文件
├── test/                  # 测试文件
├── docker/                # Docker配置
└── scripts/               # 脚本文件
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

### 运行测试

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

### 生产环境部署

1. **配置环境变量**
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

### Docker部署

```bash
# 构建镜像
docker build -t ai-code-analysis .

# 运行容器
docker run -d -p 3000:3000 --name ai-code-analysis ai-code-analysis
```

### Docker Compose部署

```bash
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f app

# 停止服务
docker-compose down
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

# 使用PM2查看日志
pm2 logs ai-code-analysis
```

### 性能监控

- 接口响应时间
- 数据库连接池状态
- AI引擎调用延迟
- 内存和CPU使用率

## 获取帮助

- 查看 [README.md](README.md) 获取详细文档
- 查看 [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) 了解项目概述
- 提交 [Issues](https://github.com/your-username/ai-code-analysis/issues) 反馈问题

## 许可证

MIT License