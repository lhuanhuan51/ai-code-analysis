import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { FeishuBot } from '../models/feishu-bot.model';
import { AIEngineService } from './ai-engine.service';
import { ProjectMemoryService } from './project-memory.service';

export interface FeishuMessage {
  chatId: string;
  content: string;
  msgType: 'text' | 'image' | 'post';
  messageId?: string;
}

export interface FeishuResponse {
  code: number;
  msg: string;
  data?: any;
}

@Injectable()
export class FeishuBotService {
  private readonly logger = new Logger(FeishuBotService.name);
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly verificationToken: string;
  private readonly encryptKey: string;

  constructor(
    @InjectModel(FeishuBot)
    private feishuBotModel: typeof FeishuBot,
    private readonly aiEngineService: AIEngineService,
    private readonly projectMemoryService: ProjectMemoryService,
    private readonly configService: ConfigService,
  ) {
    this.appId = this.configService.get('feishu.appId');
    this.appSecret = this.configService.get('feishu.appSecret');
    this.verificationToken = this.configService.get('feishu.verificationToken');
    this.encryptKey = this.configService.get('feishu.encryptKey');
  }

  async handleMessage(message: FeishuMessage): Promise<FeishuResponse> {
    try {
      this.logger.log(`收到飞书消息: ${message.chatId}`);

      // 查找关联的项目
      const bot = await this.feishuBotModel.findOne({
        where: { chatId: message.chatId, status: 'active' },
      });

      if (!bot) {
        return {
          code: 404,
          msg: '未找到关联的项目配置',
        };
      }

      // 获取项目记忆
      const memories = await this.projectMemoryService.getProjectMemories(bot.projectId);
      const memoryContext = memories
        .map(m => m.content)
        .join('\n\n')
        .substring(0, 2000); // 限制上下文长度

      // 调用AI引擎处理问题
      const aiResponse = await this.aiEngineService.processRequest({
        prompt: message.content,
        context: memoryContext,
        engine: 'mimo',
      });

      // 发送回复
      await this.sendReply(message.chatId, aiResponse.content, message.messageId);

      // 更新机器人统计
      await this.feishuBotModel.update(
        {
          lastActiveAt: new Date(),
          messageCount: bot.messageCount + 1,
        },
        { where: { id: bot.id } },
      );

      return {
        code: 0,
        msg: 'success',
        data: {
          reply: aiResponse.content,
          processingTime: aiResponse.processingTime,
        },
      };
    } catch (error) {
      this.logger.error(`处理飞书消息失败: ${error.message}`);
      return {
        code: 500,
        msg: `处理失败: ${error.message}`,
      };
    }
  }

  async sendReply(chatId: string, content: string, messageId?: string): Promise<void> {
    try {
      // 这里实现发送消息到飞书的逻辑
      // 需要调用飞书API
      this.logger.log(`发送回复到飞书群: ${chatId}`);
      
      // 模拟发送
      console.log(`飞书回复: ${content}`);
    } catch (error) {
      this.logger.error(`发送飞书回复失败: ${error.message}`);
      throw error;
    }
  }

  async registerBot(chatId: string, chatName: string, projectId: number): Promise<FeishuBot> {
    // 检查是否已存在
    const existingBot = await this.feishuBotModel.findOne({
      where: { chatId },
    });

    if (existingBot) {
      // 更新现有配置
      await this.feishuBotModel.update(
        { chatName, projectId, status: 'active' },
        { where: { id: existingBot.id } },
      );
      return this.feishuBotModel.findByPk(existingBot.id);
    }

    // 创建新配置
    const bot = await this.feishuBotModel.create({
      chatId,
      chatName,
      projectId,
      status: 'active',
    });

    this.logger.log(`飞书机器人已注册: ${chatName} -> 项目${projectId}`);
    return bot;
  }

  async unregisterBot(chatId: string): Promise<void> {
    await this.feishuBotModel.update(
      { status: 'inactive' },
      { where: { chatId } },
    );
    this.logger.log(`飞书机器人已注销: ${chatId}`);
  }

  async listBots(projectId?: number): Promise<FeishuBot[]> {
    const where: any = { status: 'active' };
    if (projectId) {
      where.projectId = projectId;
    }

    return this.feishuBotModel.findAll({
      where,
      order: [['chatName', 'ASC']],
    });
  }

  async getBotByChatId(chatId: string): Promise<FeishuBot> {
    return this.feishuBotModel.findOne({
      where: { chatId, status: 'active' },
    });
  }

  async verifyWebhook(token: string, challenge: string): Promise<string> {
    // 验证飞书webhook
    if (token !== this.verificationToken) {
      throw new Error('验证token不匹配');
    }

    return challenge;
  }

  async handleWebhookEvent(event: any): Promise<void> {
    try {
      const { type, chat_id, content, message_id } = event;

      if (type === 'message') {
        await this.handleMessage({
          chatId: chat_id,
          content: content.text || content,
          msgType: content.msg_type || 'text',
          messageId: message_id,
        });
      }
    } catch (error) {
      this.logger.error(`处理webhook事件失败: ${error.message}`);
    }
  }
}