import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Observable, Subject } from 'rxjs';
import { ChatSession } from '../models/chat-session.model';
import { ChatMessage } from '../models/chat-message.model';
import { AIEngineService, AIRequest, AIResponse } from './ai-engine.service';
import { ProjectMemoryService } from './project-memory.service';
import { GitService } from './git.service';
import { SandboxService } from './sandbox.service';
import { Project } from '../models/project.model';
import { InjectModel as InjectModelProject } from '@nestjs/sequelize';

export interface CreateSessionRequest {
  userId: number;
  projectId: number;
  title?: string;
}

export interface SendMessageRequest {
  sessionId: number;
  content: string;
  messageType?: string;
  attachments?: object[];
}

export interface ProgressEvent {
  type: 'progress';
  step: string;
  message: string;
  percentage?: number;
  timestamp: number;
}

export interface MessageEvent {
  type: 'message_start' | 'content_delta' | 'message_end' | 'progress' | 'error';
  content?: string;
  metadata?: object;
  step?: string;
  message?: string;
  percentage?: number;
  timestamp?: number;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectModel(ChatSession)
    private chatSessionModel: typeof ChatSession,
    @InjectModel(ChatMessage)
    private chatMessageModel: typeof ChatMessage,
    @InjectModelProject(Project)
    private projectModel: typeof Project,
    private readonly aiEngineService: AIEngineService,
    private readonly projectMemoryService: ProjectMemoryService,
    private readonly gitService: GitService,
    private readonly sandboxService: SandboxService,
  ) {}

  // 创建会话
  async createSession(request: CreateSessionRequest): Promise<ChatSession> {
    this.logger.log(`创建新会话: userId=${request.userId}, projectId=${request.projectId}`);

    const session = await this.chatSessionModel.create({
      userId: request.userId,
      projectId: request.projectId,
      title: request.title || '新的聊天会话',
      status: 'active',
      messageCount: 0,
    });

    return session;
  }

  // 获取用户的会话列表
  async getUserSessions(userId: number): Promise<ChatSession[]> {
    return this.chatSessionModel.findAll({
      where: {
        userId,
        status: 'active',
      },
      order: [['lastMessageAt', 'DESC'], ['createdAt', 'DESC']],
    });
  }

  // 获取会话详情
  async getSession(sessionId: number): Promise<ChatSession | null> {
    return this.chatSessionModel.findByPk(sessionId);
  }

  // 获取会话消息列表
  async getSessionMessages(sessionId: number, limit = 50, offset = 0): Promise<ChatMessage[]> {
    return this.chatMessageModel.findAll({
      where: { sessionId },
      order: [['createdAt', 'ASC']],
      limit,
      offset,
    });
  }

  // 准备项目代码（克隆或使用缓存）
  private async prepareProjectCode(
    project: Project,
    progressCallback?: (event: ProgressEvent) => void,
  ): Promise<string> {
    const codeDir = `/tmp/project_${project.id}_${Date.now()}`;

    progressCallback?.({
      type: 'progress',
      step: 'cloning',
      message: `正在检查/克隆仓库: ${project.repositoryUrl}...`,
      percentage: 10,
      timestamp: Date.now(),
    });

    try {
      const { dir, fromCache } = await this.gitService.cloneOrGetCache(
        project.repositoryUrl,
        codeDir,
        project.defaultBranch,
        {
          token: project.accessToken,
          timeout: 60000,
          useMirror: true,
        },
      );

      progressCallback?.({
        type: 'progress',
        step: fromCache ? 'cache_hit' : 'cloned',
        message: fromCache ? '✅ 代码库缓存命中（1天内有效）' : '仓库克隆完成',
        percentage: 30,
        timestamp: Date.now(),
      });

      return dir;
    } catch (error) {
      this.logger.error(`克隆仓库失败: ${error.message}`);
      throw new Error(`仓库克隆失败: ${error.message}`);
    }
  }

  // 发送消息并获取AI回复（带进度）
  async sendMessage(
    request: SendMessageRequest,
    engine?: string,
    progressCallback?: (event: ProgressEvent) => void,
  ): Promise<{
    userMessage: ChatMessage;
    aiMessage: ChatMessage;
  }> {
    this.logger.log(`发送消息到会话 ${request.sessionId}`);

    // 获取会话信息
    const session = await this.chatSessionModel.findByPk(request.sessionId);
    if (!session) {
      throw new Error(`会话 ${request.sessionId} 不存在`);
    }

    // 创建用户消息
    const userMessage = await this.chatMessageModel.create({
      sessionId: request.sessionId,
      senderType: 'user',
      content: request.content,
      messageType: request.messageType || 'text',
      attachments: request.attachments,
    });

    // 更新会话消息计数和最后消息时间
    await session.update({
      messageCount: session.messageCount + 1,
      lastMessageAt: new Date(),
    });

    // 如果标题是默认标题，使用第一条消息内容作为标题
    if (session.title === '新的聊天会话' && session.messageCount === 0) {
      const title = request.content.substring(0, 50) + (request.content.length > 50 ? '...' : '');
      await session.update({ title });
    }

    // 获取项目信息
    const project = await this.projectModel.findByPk(session.projectId);
    if (!project) {
      throw new Error(`项目 ${session.projectId} 不存在`);
    }

    // 准备项目代码
    let codeDir: string;
    try {
      codeDir = await this.prepareProjectCode(project, progressCallback);
    } catch (error) {
      // 如果克隆失败，继续使用记忆分析
      progressCallback?.({
        type: 'progress',
        step: 'clone_failed',
        message: `仓库克隆失败，将使用项目记忆分析: ${error.message}`,
        percentage: 40,
        timestamp: Date.now(),
      });
      codeDir = '';
    }

    // 获取项目记忆作为上下文
    progressCallback?.({
      type: 'progress',
      step: 'loading_memory',
      message: '正在加载项目记忆...',
      percentage: 50,
      timestamp: Date.now(),
    });

    let context = '';
    try {
      const memories = await this.projectMemoryService.getProjectMemories(session.projectId);
      if (memories && memories.length > 0) {
        context = memories.map(m => m.content).join('\n\n').substring(0, 3000);
      }
    } catch (error) {
      this.logger.warn(`获取项目记忆失败: ${error.message}`);
    }

    // 获取历史消息作为上下文
    const recentMessages = await this.chatMessageModel.findAll({
      where: { sessionId: request.sessionId },
      order: [['createdAt', 'DESC']],
      limit: 10,
    });

    const messageHistory = recentMessages.reverse()
      .map(m => `${m.senderType === 'user' ? '用户' : 'AI'}: ${m.content}`)
      .join('\n');

    // 如果有代码目录且引擎不是Claude CLI（Claude CLI会自己读取文件），读取关键文件作为上下文
    if (codeDir && engine !== 'claude') {
      progressCallback?.({
        type: 'progress',
        step: 'reading_code',
        message: '正在读取项目代码...',
        percentage: 60,
        timestamp: Date.now(),
      });

      try {
        const files = await this.gitService.listFiles(codeDir);
        const keyFiles = files
          .filter(f => f.type === 'blob' && this.isKeyFile(f.path))
          .slice(0, 10);

        if (keyFiles.length > 0) {
          const codeContext = keyFiles
            .map(f => `文件: ${f.path}\n内容:\n${f.content.substring(0, 500)}`)
            .join('\n\n');
          context = context ? `${context}\n\n关键代码文件:\n${codeContext}` : `关键代码文件:\n${codeContext}`;
        }
      } catch (error) {
        this.logger.warn(`读取代码文件失败: ${error.message}`);
      }
    }

    // 调用AI引擎
    progressCallback?.({
      type: 'progress',
      step: 'analyzing',
      message: '正在分析代码并生成回复...',
      percentage: 70,
      timestamp: Date.now(),
    });

    const aiRequest: AIRequest = {
      prompt: request.content,
      context: context ? `项目记忆:\n${context}\n\n聊天历史:\n${messageHistory}` : messageHistory,
      engine: engine || 'claude',
      workingDirectory: codeDir || undefined,
    };

    const startTime = Date.now();
    const aiResponse = await this.aiEngineService.processRequest(aiRequest);
    const processingTime = Date.now() - startTime;

    progressCallback?.({
      type: 'progress',
      step: 'completed',
      message: '分析完成',
      percentage: 100,
      timestamp: Date.now(),
    });

    // 创建AI消息
    const aiMessage = await this.chatMessageModel.create({
      sessionId: request.sessionId,
      senderType: 'assistant',
      content: aiResponse.content,
      messageType: 'text',
      aiEngine: aiResponse.engine,
      processingTime,
      tokenUsage: aiResponse.tokenUsage,
    });

    // 更新会话
    await session.update({
      messageCount: session.messageCount + 1,
      lastMessageAt: new Date(),
    });

    return { userMessage, aiMessage };
  }

  // 发送流式消息（带进度）
  async *sendMessageStream(
    request: SendMessageRequest,
    engine?: string,
  ): AsyncGenerator<MessageEvent> {
    this.logger.log(`发送流式消息到会话 ${request.sessionId}`);

    // 获取会话信息
    const session = await this.chatSessionModel.findByPk(request.sessionId);
    if (!session) {
      throw new Error(`会话 ${request.sessionId} 不存在`);
    }

    // 创建用户消息
    const userMessage = await this.chatMessageModel.create({
      sessionId: request.sessionId,
      senderType: 'user',
      content: request.content,
      messageType: request.messageType || 'text',
      attachments: request.attachments,
    });

    // 更新会话
    await session.update({
      messageCount: session.messageCount + 1,
      lastMessageAt: new Date(),
    });

    // 如果标题是默认标题，使用第一条消息内容作为标题
    if (session.title === '新的聊天会话' && session.messageCount === 0) {
      const title = request.content.substring(0, 50) + (request.content.length > 50 ? '...' : '');
      await session.update({ title });
    }

    // 获取项目信息
    const project = await this.projectModel.findByPk(session.projectId);
    if (!project) {
      throw new Error(`项目 ${session.projectId} 不存在`);
    }

    // 发送进度：开始
    yield {
      type: 'progress',
      step: 'starting',
      message: '开始处理您的请求...',
      percentage: 0,
      timestamp: Date.now(),
    };

    // 准备项目代码
    let codeDir: string;
    try {
      // 发送进度：克隆中
      yield {
        type: 'progress',
        step: 'cloning',
        message: `正在克隆仓库: ${project.repositoryUrl}...`,
        percentage: 10,
        timestamp: Date.now(),
      };

      codeDir = await this.prepareProjectCode(project);

      yield {
        type: 'progress',
        step: 'cloned',
        message: '仓库克隆完成',
        percentage: 30,
        timestamp: Date.now(),
      };
    } catch (error) {
      yield {
        type: 'progress',
        step: 'clone_failed',
        message: `仓库克隆失败: ${error.message}，将使用项目记忆分析`,
        percentage: 30,
        timestamp: Date.now(),
      };
      codeDir = '';
    }

    // 发送进度：加载记忆
    yield {
      type: 'progress',
      step: 'loading_memory',
      message: '正在加载项目记忆...',
      percentage: 40,
      timestamp: Date.now(),
    };

    // 获取项目记忆作为上下文（Claude CLI不需要，它会自己读取项目文件）
    let context = '';
    if (engine !== 'claude') {
      try {
        const memories = await this.projectMemoryService.getProjectMemories(session.projectId);
        if (memories && memories.length > 0) {
          context = memories.map(m => m.content).join('\n\n').substring(0, 3000);
        }
      } catch (error) {
        this.logger.warn(`获取项目记忆失败: ${error.message}`);
      }
    }

    // 获取历史消息作为上下文（Claude CLI不需要，它会自己处理上下文）
    let messageHistory = '';
    if (engine !== 'claude') {
      const recentMessages = await this.chatMessageModel.findAll({
        where: { sessionId: request.sessionId },
        order: [['createdAt', 'DESC']],
        limit: 10,
      });

      messageHistory = recentMessages.reverse()
        .map(m => `${m.senderType === 'user' ? '用户' : 'AI'}: ${m.content}`)
        .join('\n');
    }

    // 如果有代码目录且引擎不是Claude CLI（Claude CLI会自己读取文件），读取关键文件
    if (codeDir && engine !== 'claude') {
      yield {
        type: 'progress',
        step: 'reading_code',
        message: '正在读取项目代码...',
        percentage: 50,
        timestamp: Date.now(),
      };

      try {
        const files = await this.gitService.listFiles(codeDir);
        const blobFiles = files.filter(f => f.type === 'blob');
        this.logger.log(`仓库文件总数: ${files.length}, 源码文件: ${blobFiles.length}`);
        
        // 1. 生成项目文件树结构
        const allPaths = blobFiles.map(f => f.path);
        const fileTree = this.buildFileTree(allPaths);
        
        // 2. 读取关键文件内容
        const keyFiles = blobFiles
          .filter(f => this.isKeyFile(f.path) && f.content && f.content.trim().length > 0)
          .slice(0, 20);

        this.logger.log(`匹配到关键文件: ${keyFiles.length} 个`);
        if (keyFiles.length > 0) {
          this.logger.log(`关键文件列表: ${keyFiles.map(f => f.path).join(', ')}`);
        }

        // 3. 构建代码上下文：文件树 + 关键文件内容
        let codeContext = `\n\n## 项目文件结构\n\`\`\`\n${fileTree}\n\`\`\``;
        
        if (keyFiles.length > 0) {
          const fileContents = keyFiles
            .map(f => {
              const content = f.content.substring(0, 3000);
              return `### ${f.path}\n\`\`\`\n${content}\n\`\`\``;
            })
            .join('\n\n');
          codeContext += `\n\n## 关键文件内容\n\n${fileContents}`;
        } else {
          // 降级：读取前5个有内容的源码文件
          this.logger.warn('未匹配到关键文件，降级读取前5个源码文件');
          const fallbackFiles = blobFiles
            .filter(f => f.content && f.content.trim().length > 10 && 
              /\.(ts|tsx|js|jsx|py|go|rs|vue|svelte|swift|kt|java|c|cpp)$/.test(f.path))
            .slice(0, 5);
          
          if (fallbackFiles.length > 0) {
            const fileContents = fallbackFiles
              .map(f => `### ${f.path}\n\`\`\`\n${f.content.substring(0, 3000)}\n\`\`\``)
              .join('\n\n');
            codeContext += `\n\n## 源码文件内容\n\n${fileContents}`;
          }
        }

        context = context ? `${context}\n${codeContext}` : codeContext;

        yield {
          type: 'progress',
          step: 'code_read',
          message: `已读取 ${keyFiles.length} 个关键文件，项目文件树已生成`,
          percentage: 60,
          timestamp: Date.now(),
        };
      } catch (error) {
        this.logger.error(`读取代码失败: ${error.message}`);
        yield {
          type: 'progress',
          step: 'read_failed',
          message: `读取代码失败: ${error.message}`,
          percentage: 60,
          timestamp: Date.now(),
        };
      }
    }

    // 发送进度：分析中
    yield {
      type: 'progress',
      step: 'analyzing',
      message: '正在分析代码并生成回复...',
      percentage: 70,
      timestamp: Date.now(),
    };

    // 构建项目元数据
    const projectMetadata = `项目信息：
- 项目名称: ${project.name}
- 项目描述: ${project.description || '无描述'}
- 仓库地址: ${project.repositoryUrl}
- 默认分支: ${project.defaultBranch}`;

    // 构建AI请求 - 根据引擎类型构建不同的提示
    let systemPrompt: string;
    if (engine === 'claude') {
      // Claude CLI会自己读取代码文件，我们只需要提供项目元数据
      // Claude CLI有自己的系统提示，我们只需要提供必要的上下文
      systemPrompt = `${projectMetadata}\n\n请分析上述项目并回答用户的问题。`;
    } else {
      // 其他引擎需要明确告诉AI代码已经在上下文中
      systemPrompt = context
        ? `你是一个专业的代码分析助手。我已经将仓库的代码文件放在了下方的"代码上下文"部分。请基于这些代码回答用户的问题。\n\n${projectMetadata}\n\n代码上下文:\n${context}\n\n聊天历史:\n${messageHistory}`
        : `你是一个专业的代码分析助手。以下是项目相关信息：\n${projectMetadata}\n\n请回答用户的问题。\n\n聊天历史:\n${messageHistory}`;
    }

    const aiRequest: AIRequest = {
      prompt: `${systemPrompt}\n\n用户问题: ${request.content}`,
      context: '',
      engine: engine || 'claude',
      stream: true,
      workingDirectory: codeDir || undefined,
    };

    // 发送消息开始事件
    yield { type: 'message_start', metadata: { userMessageId: userMessage.id } };

    // 获取流式响应
    const startTime = Date.now();
    let fullContent = '';

    try {
      const observable = this.aiEngineService.processStreamRequest(aiRequest);

      // 将Observable转换为AsyncGenerator
      yield* this.observableToAsyncGenerator(observable, (response) => {
        fullContent += response.content;
        return { type: 'content_delta' as const, content: response.content };
      });
    } catch (aiError) {
      this.logger.error(`AI引擎处理失败: ${aiError.message}`);
      
      // 如果AI引擎失败，返回错误提示
      const errorContent = `抱歉，AI分析服务暂时不可用（${aiError.message}）。请稍后重试。`;
      fullContent = errorContent;
      yield { type: 'content_delta', content: errorContent };
    }

    const processingTime = Date.now() - startTime;

    // 发送进度：完成
    yield {
      type: 'progress',
      step: 'completed',
      message: `分析完成，耗时 ${(processingTime / 1000).toFixed(1)} 秒`,
      percentage: 100,
      timestamp: Date.now(),
    };

    // 创建AI消息
    const aiMessage = await this.chatMessageModel.create({
      sessionId: request.sessionId,
      senderType: 'assistant',
      content: fullContent,
      messageType: 'text',
      aiEngine: engine || 'mimo',
      processingTime,
    });

    // 更新会话
    await session.update({
      messageCount: session.messageCount + 1,
      lastMessageAt: new Date(),
    });

    // 发送消息结束事件
    yield {
      type: 'message_end',
      metadata: {
        aiMessageId: aiMessage.id,
        processingTime,
      },
    };
  }

  // Observable转AsyncGenerator辅助方法
  private async *observableToAsyncGenerator(
    observable: Observable<AIResponse>,
    transform: (item: AIResponse) => { type: 'content_delta'; content: string },
  ): AsyncGenerator<{ type: 'content_delta'; content: string }> {
    // 使用队列和Promise来实现异步迭代
    const queue: AIResponse[] = [];
    let resolve: (() => void) | null = null;
    let completed = false;
    let error: Error | null = null;

    const subscription = observable.subscribe({
      next: (item: AIResponse) => {
        queue.push(item);
        if (resolve) {
          resolve();
          resolve = null;
        }
      },
      error: (err: Error) => {
        error = err;
        completed = true;
        if (resolve) {
          resolve();
          resolve = null;
        }
      },
      complete: () => {
        completed = true;
        if (resolve) {
          resolve();
          resolve = null;
        }
      },
    });

    try {
      while (true) {
        if (queue.length > 0) {
          const item = queue.shift()!;
          yield transform(item);
        } else if (completed) {
          break;
        } else {
          // 等待新的数据或完成信号
          await new Promise<void>((res) => {
            resolve = res;
          });
        }
      }
      
      if (error) {
        throw error;
      }
    } finally {
      subscription.unsubscribe();
    }
  }

  // 删除会话
  async deleteSession(sessionId: number): Promise<void> {
    const session = await this.chatSessionModel.findByPk(sessionId);
    if (session) {
      await session.update({ status: 'deleted' });
    }
  }

  // 更新会话标题
  async updateSessionTitle(sessionId: number, title: string): Promise<void> {
    const session = await this.chatSessionModel.findByPk(sessionId);
    if (session) {
      await session.update({ title });
    }
  }

  // 清空会话消息
  async clearSessionMessages(sessionId: number): Promise<void> {
    await this.chatMessageModel.destroy({
      where: { sessionId },
    });

    const session = await this.chatSessionModel.findByPk(sessionId);
    if (session) {
      await session.update({ messageCount: 0 });
    }
  }

  // 清除项目缓存
  async clearProjectCache(projectId?: number): Promise<void> {
    this.gitService.clearCache();
    this.logger.log('已清除所有仓库缓存');
  }

  // 判断是否为需要排除的文件（二进制、lock文件等）
  private shouldSkipFile(path: string): boolean {
    const lowerPath = path.toLowerCase();
    return /\.(png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|map|lock)$/.test(lowerPath) ||
      lowerPath.includes('node_modules') ||
      lowerPath.includes('.git/') ||
      lowerPath.includes('dist/') ||
      lowerPath.includes('build/') ||
      lowerPath.includes('.next/') ||
      lowerPath.includes('coverage/');
  }

  // 判断是否为关键文件 - 宽松匹配，尽可能多包含有用文件
  private isKeyFile(path: string): boolean {
    const lowerPath = path.toLowerCase();
    const fileName = lowerPath.split('/').pop() || '';
    
    // 排除无关文件
    if (this.shouldSkipFile(path)) {
      return false;
    }
    
    // 1. 匹配项目配置文件（精确文件名）
    if (/^(package\.json|tsconfig\.json|readme\.md|dockerfile|docker-compose\.|\.env|\.gitignore|makefile|cargo\.toml|go\.mod|pyproject\.toml|setup\.py|requirements\.txt|\.eslintrc|\.prettierrc|\.babelrc|babel\.config|jest\.config|vitest\.config|vite\.config|webpack\.config|rollup\.config|postcss\.config|tailwind\.config|components\.json|rust-toolchain)/.test(fileName)) {
      return true;
    }
    
    // 2. 包含config关键词的文件
    if (fileName.includes('config')) {
      return true;
    }
    
    // 3. 源码文件（.ts/.tsx/.js/.jsx/.py/.go/.rs/.vue/.svelte/.svelte）
    if (/\.(ts|tsx|js|jsx|py|go|rs|vue|svelte|swift|kt|java|c|cpp|h|hpp)$/.test(lowerPath)) {
      return true;
    }
    
    // 4. 文档和标记文件
    if (/\.(md|mdx|txt|rst)$/.test(lowerPath) && !lowerPath.includes('changelog')) {
      return true;
    }
    
    return false;
  }

  // 根据文件路径列表生成文件树字符串
  private buildFileTree(paths: string[]): string {
    const tree: any = {};
    
    for (const p of paths) {
      if (this.shouldSkipFile(p)) continue;
      const parts = p.split('/');
      let current = tree;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (i === parts.length - 1) {
          current[part] = null; // 文件
        } else {
          if (!current[part]) current[part] = {};
          current = current[part];
        }
      }
    }
    
    const lines: string[] = [];
    const printTree = (obj: any, prefix: string = '') => {
      const entries = Object.entries(obj).sort(([a, va], [b, vb]) => {
        // 目录排在前面
        if (va !== null && vb === null) return -1;
        if (va === null && vb !== null) return 1;
        return a.localeCompare(b);
      });
      
      for (const [name, value] of entries) {
        if (value !== null) {
          // 目录
          lines.push(`${prefix}${name}/`);
          printTree(value, prefix + '  ');
        } else {
          // 文件
          lines.push(`${prefix}${name}`);
        }
      }
    };
    
    printTree(tree);
    return lines.join('\n');
  }
}