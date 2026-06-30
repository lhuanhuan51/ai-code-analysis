import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject } from 'rxjs';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';

export interface AIRequest {
  prompt: string;
  context?: string;
  engine?: string;
  stream?: boolean;
  maxTokens?: number;
  temperature?: number;
  attachments?: Array<{
    type: 'image' | 'file';
    data: string;
    mimeType?: string;
  }>;
  workingDirectory?: string; // 工作目录（用于Claude CLI等需要文件访问的引擎）
}

export interface AIResponse {
  content: string;
  engine: string;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  processingTime: number;
  metadata?: object;
}

@Injectable()
export class AIEngineService {
  private readonly logger = new Logger(AIEngineService.name);
  private readonly engines: Map<string, any> = new Map();

  constructor(private readonly configService: ConfigService) {
    this.initializeEngines();
  }

  private initializeEngines() {
    this.logger.log('开始初始化AI引擎...');
    
    // 初始化Claude引擎（通过Claude CLI命令行工具）
    const claudeConfig = this.configService.get('ai.engines.claude');
    this.logger.log(`Claude配置: enabled=${claudeConfig?.enabled}`);
    if (claudeConfig?.enabled) {
      this.engines.set('claude', {
        name: 'Claude',
        config: claudeConfig,
        handler: (request: AIRequest, config: any, stream: boolean, subject?: Subject<AIResponse>) => 
          this.handleClaudeCLIRequest(request, config, stream, subject),
      });
    }

    // 初始化Kimi引擎
    const kimiConfig = this.configService.get('ai.engines.kimi');
    this.logger.log(`Kimi配置: enabled=${kimiConfig?.enabled}, apiKey=${kimiConfig?.apiKey ? '***' : '空'}`);
    if (kimiConfig?.enabled) {
      this.engines.set('kimi', {
        name: 'Kimi',
        config: {
          ...kimiConfig,
          baseUrl: kimiConfig.baseUrl || 'https://api.moonshot.cn/v1',
        },
        handler: (request: AIRequest, config: any, stream: boolean, subject?: Subject<AIResponse>) => 
          this.handleOpenAICompatibleRequest(request, config, stream, subject, 'kimi'),
      });
    }

    // 初始化Gemini引擎
    const geminiConfig = this.configService.get('ai.engines.gemini');
    this.logger.log(`Gemini配置: enabled=${geminiConfig?.enabled}, apiKey=${geminiConfig?.apiKey ? '***' : '空'}`);
    if (geminiConfig?.enabled) {
      this.engines.set('gemini', {
        name: 'Gemini',
        config: geminiConfig,
        handler: this.handleGeminiRequest.bind(this),
      });
    }

    // 初始化Mimo引擎
    const mimoConfig = this.configService.get('ai.engines.mimo');
    this.logger.log(`Mimo配置: enabled=${mimoConfig?.enabled}, apiKey=${mimoConfig?.apiKey ? '***' : '空'}, baseUrl=${mimoConfig?.baseUrl}`);
    if (mimoConfig?.enabled) {
      this.engines.set('mimo', {
        name: 'Mimo',
        config: mimoConfig,
        handler: (request: AIRequest, config: any, stream: boolean, subject?: Subject<AIResponse>) => 
          this.handleOpenAICompatibleRequest(request, config, stream, subject, 'mimo'),
      });
    }

    this.logger.log(`已初始化 ${this.engines.size} 个AI引擎: ${Array.from(this.engines.keys()).join(', ')}`);
  }

  async processRequest(request: AIRequest): Promise<AIResponse> {
    const engineName = request.engine || this.configService.get('ai.defaultEngine');
    const engine = this.engines.get(engineName);

    if (!engine) {
      throw new Error(`AI引擎 ${engineName} 未找到或未启用`);
    }

    const startTime = Date.now();

    try {
      const response = await engine.handler(request, engine.config, false, undefined, engineName);
      const processingTime = Date.now() - startTime;

      return {
        ...response,
        engine: engineName,
        processingTime,
      };
    } catch (error) {
      this.logger.error(`AI引擎 ${engineName} 处理失败: ${error.message}`);
      throw error;
    }
  }

  processStreamRequest(request: AIRequest): Subject<AIResponse> {
    const subject = new Subject<AIResponse>();
    const engineName = request.engine || this.configService.get('ai.defaultEngine');
    const engine = this.engines.get(engineName);

    if (!engine) {
      subject.error(new Error(`AI引擎 ${engineName} 未找到或未启用`));
      return subject;
    }

    // 异步处理流式响应
    this.processStreamWithEngine(engine, request, subject, engineName);

    return subject;
  }

  private async processStreamWithEngine(
    engine: any,
    request: AIRequest,
    subject: Subject<AIResponse>,
    engineName: string,
  ) {
    try {
      await engine.handler(request, engine.config, true, subject, engineName);
      subject.complete();
    } catch (error) {
      this.logger.error(`流式处理失败: ${error.message}`);
      subject.error(error);
    }
  }

  // OpenAI兼容协议的流式/非流式请求（支持Claude/Kimi/Mimo）
  private async handleOpenAICompatibleRequest(
    request: AIRequest,
    config: any,
    stream: boolean,
    subject?: Subject<AIResponse>,
    engineName?: string,
  ): Promise<AIResponse | void> {
    const baseUrl = config.baseUrl || 'https://api.openai.com/v1';
    const apiKey = config.apiKey;
    const model = config.model;
    const protocol = config.protocol || 'openai'; // openai 或 anthropic
    
    this.logger.log(`API请求: engine=${engineName}, protocol=${protocol}, baseUrl=${baseUrl}, apiKey=${apiKey ? apiKey.substring(0, 8) + '...' : '空'}, model=${model}, stream=${stream}`);

    // Anthropic协议使用不同的请求格式
    if (protocol === 'anthropic') {
      return this.handleAnthropicCompatibleRequest(request, config, stream, subject, engineName);
    }

    const messages: any[] = [];

    // 添加系统提示
    if (request.context) {
      messages.push({ role: 'system', content: `你是一个专业的代码分析助手。以下是项目相关上下文：\n${request.context}` });
    } else {
      messages.push({ role: 'system', content: '你是一个专业的代码分析助手，擅长分析代码结构、发现潜在问题并提供优化建议。' });
    }

    // 添加用户消息
    messages.push({ role: 'user', content: request.prompt });

    const body = {
      model,
      messages,
      max_tokens: request.maxTokens || config.maxTokens || 4096,
      temperature: request.temperature ?? 0.7,
      stream,
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    };

    const url = `${baseUrl}/chat/completions`;

    if (stream && subject) {
      // 流式请求
      await this.streamFetch(url, headers, body, subject, config.name);
    } else {
      // 非流式请求
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API请求失败 (${response.status}): ${errorText}`);
      }

      const data = await response.json();
      const choice = data.choices?.[0];

      return {
        content: choice?.message?.content || '无响应内容',
        engine: '',
        tokenUsage: {
          promptTokens: data.usage?.prompt_tokens || 0,
          completionTokens: data.usage?.completion_tokens || 0,
          totalTokens: data.usage?.total_tokens || 0,
        },
        processingTime: 0,
      };
    }
  }

  // SSE流式请求（支持OpenAI和Anthropic格式）
  private async streamFetch(
    url: string,
    headers: Record<string, string>,
    body: any,
    subject: Subject<AIResponse>,
    engineName: string,
  ) {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API流式请求失败 (${response.status}): ${errorText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('无法获取响应流');

    const decoder = new TextDecoder();
    let buffer = '';

    // 检测是否为Anthropic格式（通过x-api-key头判断）
    const isAnthropic = 'anthropic-version' in headers;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        const data = trimmed.slice(6);
        if (data === '[DONE]') return;

        try {
          const parsed = JSON.parse(data);

          if (isAnthropic) {
            // Anthropic SSE格式: event: content_block_delta, data: {"type":"content_block_delta",...}
            if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
              subject.next({
                content: parsed.delta.text,
                engine: engineName,
                tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
                processingTime: 0,
              });
            }
          } else {
            // OpenAI SSE格式: data: {"choices":[{"delta":{"content":"..."}}]}
            const delta = parsed.choices?.[0]?.delta;
            const content = delta?.content;

            if (content) {
              subject.next({
                content,
                engine: engineName,
                tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
                processingTime: 0,
              });
            }
          }
        } catch (e) {
          // 忽略解析错误的行
        }
      }
    }
  }

  // Anthropic兼容协议请求（支持MiMo等Anthropic兼容API）
  private async handleAnthropicCompatibleRequest(
    request: AIRequest,
    config: any,
    stream: boolean,
    subject?: Subject<AIResponse>,
    engineName?: string,
  ): Promise<AIResponse | void> {
    const baseUrl = config.baseUrl || 'https://api.anthropic.com';
    const apiKey = config.apiKey;
    const model = config.model;

    const messages: any[] = [];
    if (request.context) {
      messages.push({ role: 'user', content: `以下是项目上下文：\n\n${request.context}\n\n用户问题：${request.prompt}` });
    } else {
      messages.push({ role: 'user', content: request.prompt });
    }

    const body: any = {
      model,
      messages,
      max_tokens: request.maxTokens || config.maxTokens || 4096,
      stream,
    };

    // 添加图片附件支持
    if (request.attachments && request.attachments.length > 0) {
      const content: any[] = [];
      if (request.context) {
        content.push({ type: 'text', text: `以下是项目上下文：\n\n${request.context}\n\n用户问题：${request.prompt}` });
      } else {
        content.push({ type: 'text', text: request.prompt });
      }
      for (const att of request.attachments) {
        if (att.type === 'image' && att.data) {
          const base64Data = att.data.replace(/^data:image\/\w+;base64,/, '');
          content.push({
            type: 'image',
            source: {
              type: 'base64',
              media_type: att.mimeType || 'image/png',
              data: base64Data,
            },
          });
        }
      }
      body.messages = [{ role: 'user', content }];
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    };

    const url = `${baseUrl}/v1/messages`;

    this.logger.log(`Anthropic API请求: engine=${engineName}, url=${url}, model=${model}, stream=${stream}`);
    this.logger.log(`Anthropic请求头: ${JSON.stringify({ 'x-api-key': apiKey?.substring(0, 10) + '...', 'anthropic-version': '2023-06-01' })}`);

    if (stream && subject) {
      await this.streamFetch(url, headers, body, subject, engineName || 'mimo');
    } else {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Anthropic API请求失败 (${response.status}): ${errorText}`);
      }

      const data = await response.json();
      const content = data.content?.[0]?.text || '无响应内容';

      return {
        content,
        engine: engineName || 'mimo',
        tokenUsage: {
          promptTokens: data.usage?.input_tokens || 0,
          completionTokens: data.usage?.output_tokens || 0,
          totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
        },
        processingTime: 0,
      };
    }
  }

  // Gemini API请求
  private async handleGeminiRequest(
    request: AIRequest,
    config: any,
    stream: boolean,
    subject?: Subject<AIResponse>,
  ): Promise<AIResponse | void> {
    const apiKey = config.apiKey;
    const model = config.model || 'gemini-pro';
    const baseUrl = 'https://generativelanguage.googleapis.com/v1beta';

    const parts: any[] = [];

    if (request.context) {
      parts.push({ text: `项目上下文：\n${request.context}\n\n用户问题：${request.prompt}` });
    } else {
      parts.push({ text: request.prompt });
    }

    // 添加图片附件
    if (request.attachments) {
      for (const att of request.attachments) {
        if (att.type === 'image' && att.data) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType || 'image/png',
              data: att.data.replace(/^data:image\/\w+;base64,/, ''),
            },
          });
        }
      }
    }

    const url = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          maxOutputTokens: request.maxTokens || config.maxTokens || 4096,
          temperature: request.temperature ?? 0.7,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API请求失败 (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '无响应内容';

    if (stream && subject) {
      subject.next({
        content,
        engine: 'gemini',
        tokenUsage: {
          promptTokens: data.usageMetadata?.promptTokenCount || 0,
          completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata?.totalTokenCount || 0,
        },
        processingTime: 0,
      });
    } else {
      return {
        content,
        engine: 'gemini',
        tokenUsage: {
          promptTokens: data.usageMetadata?.promptTokenCount || 0,
          completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata?.totalTokenCount || 0,
        },
        processingTime: 0,
      };
    }
  }

  // Claude CLI命令行工具调用（非交互模式）
  private async handleClaudeCLIRequest(
    request: AIRequest,
    config: any,
    stream: boolean,
    subject?: Subject<AIResponse>,
  ): Promise<AIResponse | void> {
    this.logger.log(`Claude CLI请求: stream=${stream}`);

    // 构建提示词，包含上下文和用户问题
    let prompt = request.prompt;
    if (request.context) {
      prompt = `以下是项目上下文：\n\n${request.context}\n\n用户问题：${request.prompt}`;
    }

    // 使用claude命令行工具的非交互模式
    // claude -p "提示词" --output-format json
    const args = [
      '-p', prompt,
      '--output-format', 'json',
      '--max-turns', '3', // 允许多轮工具调用
      '--verbose', // 显示详细输出
    ];

    // 如果配置了API Key和Base URL，通过环境变量传递
    const env = { ...process.env };
    if (config.apiKey) {
      env.ANTHROPIC_API_KEY = config.apiKey;
      env.ANTHROPIC_AUTH_TOKEN = config.apiKey; // MiMo平台使用ANTHROPIC_AUTH_TOKEN
    }
    if (config.baseUrl) {
      env.ANTHROPIC_BASE_URL = config.baseUrl;
    }
    if (config.model) {
      env.ANTHROPIC_MODEL = config.model;
      env.ANTHROPIC_DEFAULT_SONNET_MODEL = config.model;
      env.ANTHROPIC_DEFAULT_OPUS_MODEL = config.model;
      env.ANTHROPIC_DEFAULT_HAIKU_MODEL = config.model;
    }

    this.logger.log(`执行Claude CLI: claude ${args.slice(0, 2).join(' ')}...`);

    return new Promise((resolve, reject) => {
      const child = spawn('claude', args, {
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 120000, // 2分钟超时
        cwd: request.workingDirectory || process.cwd(),
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data: Buffer) => {
        const chunk = data.toString();
        stdout += chunk;
        
        // 如果是流式模式，逐行发送
        if (stream && subject) {
          const lines = chunk.split('\n');
          for (const line of lines) {
            if (line.trim()) {
              subject.next({
                content: line,
                engine: 'claude',
                tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
                processingTime: 0,
              });
            }
          }
        }
      });

      child.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
        this.logger.debug(`Claude CLI stderr: ${data.toString()}`);
      });

      child.on('close', (code) => {
        this.logger.log(`Claude CLI退出码: ${code}`);

        if (code !== 0) {
          const error = new Error(`Claude CLI执行失败 (exit ${code}): ${stderr}`);
          if (stream && subject) {
            subject.error(error);
          }
          reject(error);
          return;
        }

        try {
          // 尝试解析JSON输出
          const result = JSON.parse(stdout);
          const content = result.result || result.content || stdout;
          
          const response: AIResponse = {
            content,
            engine: 'claude',
            tokenUsage: {
              promptTokens: result.usage?.input_tokens || 0,
              completionTokens: result.usage?.output_tokens || 0,
              totalTokens: (result.usage?.input_tokens || 0) + (result.usage?.output_tokens || 0),
            },
            processingTime: 0,
          };

          if (stream && subject) {
            subject.next(response);
            subject.complete();
          }
          resolve(response);
        } catch (e) {
          // 如果JSON解析失败，直接使用stdout
          const response: AIResponse = {
            content: stdout || 'Claude CLI无输出',
            engine: 'claude',
            tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
            processingTime: 0,
          };

          if (stream && subject) {
            subject.next(response);
            subject.complete();
          }
          resolve(response);
        }
      });

      child.on('error', (error) => {
        this.logger.error(`Claude CLI执行错误: ${error.message}`);
        if (stream && subject) {
          subject.error(error);
        }
        reject(error);
      });
    });
  }

  getAvailableEngines(): string[] {
    return Array.from(this.engines.keys());
  }

  getEngineConfig(engineName: string): any {
    return this.engines.get(engineName)?.config;
  }
}