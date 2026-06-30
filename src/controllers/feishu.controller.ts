import { Controller, Post, Get, Delete, Body, Param, Query, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { FeishuBotService, FeishuMessage } from '../services/feishu-bot.service';

@ApiTags('feishu')
@Controller('api/feishu')
export class FeishuController {
  constructor(private readonly feishuBotService: FeishuBotService) {}

  @Post('webhook')
  @ApiOperation({ summary: '飞书Webhook回调' })
  @ApiResponse({ status: 200, description: '处理成功' })
  async handleWebhook(
    @Body() body: any,
    @Headers('x-feishu-request-id') requestId?: string,
  ) {
    // 验证请求
    if (body.challenge) {
      // 验证webhook
      const challenge = await this.feishuBotService.verifyWebhook(
        body.token,
        body.challenge,
      );
      return { challenge };
    }

    // 处理消息
    if (body.event) {
      await this.feishuBotService.handleWebhookEvent(body.event);
    }

    return { code: 0, msg: 'success' };
  }

  @Post('message')
  @ApiOperation({ summary: '发送飞书消息' })
  @ApiResponse({ status: 200, description: '发送成功' })
  async sendMessage(@Body() message: FeishuMessage) {
    return this.feishuBotService.handleMessage(message);
  }

  @Post('register')
  @ApiOperation({ summary: '注册飞书机器人' })
  @ApiResponse({ status: 201, description: '注册成功' })
  async registerBot(
    @Body() body: { chatId: string; chatName: string; projectId: number },
  ) {
    const bot = await this.feishuBotService.registerBot(
      body.chatId,
      body.chatName,
      body.projectId,
    );
    return bot;
  }

  @Delete('unregister/:chatId')
  @ApiOperation({ summary: '注销飞书机器人' })
  @ApiResponse({ status: 200, description: '注销成功' })
  async unregisterBot(@Param('chatId') chatId: string) {
    await this.feishuBotService.unregisterBot(chatId);
    return { message: '机器人已注销' };
  }

  @Get('bots')
  @ApiOperation({ summary: '获取机器人列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async listBots(@Query('projectId') projectId?: number) {
    return this.feishuBotService.listBots(projectId);
  }

  @Get('bots/:chatId')
  @ApiOperation({ summary: '获取机器人信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getBot(@Param('chatId') chatId: string) {
    return this.feishuBotService.getBotByChatId(chatId);
  }

  @Post('test')
  @ApiOperation({ summary: '测试机器人' })
  @ApiResponse({ status: 200, description: '测试成功' })
  async testBot(
    @Body() body: { chatId: string; message: string },
  ) {
    const bot = await this.feishuBotService.getBotByChatId(body.chatId);
    if (!bot) {
      return { code: 404, msg: '机器人不存在' };
    }

    // 发送测试消息
    await this.feishuBotService.sendReply(body.chatId, `测试消息: ${body.message}`);

    return { code: 0, msg: '测试消息已发送' };
  }
}