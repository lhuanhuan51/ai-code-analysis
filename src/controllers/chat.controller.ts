import { Controller, Get, Post, Put, Delete, Body, Param, Query, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ChatService, CreateSessionRequest, SendMessageRequest } from '../services/chat.service';

@ApiTags('chat')
@Controller('api/chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('sessions')
  @ApiOperation({ summary: '创建聊天会话' })
  @ApiResponse({ status: 201, description: '创建成功' })
  async createSession(@Body() request: CreateSessionRequest) {
    return this.chatService.createSession(request);
  }

  @Get('sessions')
  @ApiOperation({ summary: '获取用户会话列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getUserSessions(@Query('userId') userId: number) {
    return this.chatService.getUserSessions(userId || 1);
  }

  @Get('sessions/:id')
  @ApiOperation({ summary: '获取会话详情' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getSession(@Param('id') id: number) {
    return this.chatService.getSession(id);
  }

  @Get('sessions/:id/messages')
  @ApiOperation({ summary: '获取会话消息列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getSessionMessages(
    @Param('id') id: number,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.chatService.getSessionMessages(id, limit, offset);
  }

  @Post('sessions/:id/messages')
  @ApiOperation({ summary: '发送消息' })
  @ApiResponse({ status: 201, description: '发送成功' })
  async sendMessage(
    @Param('id') sessionId: number,
    @Body() body: { content: string; messageType?: string; attachments?: object[]; engine?: string },
  ) {
    const request: SendMessageRequest = {
      sessionId,
      content: body.content,
      messageType: body.messageType,
      attachments: body.attachments,
    };
    return this.chatService.sendMessage(request, body.engine);
  }

  @Post('sessions/:id/messages/stream')
  @ApiOperation({ summary: '发送流式消息' })
  async sendMessageStream(
    @Param('id') sessionId: number,
    @Body() body: { content: string; messageType?: string; attachments?: object[]; engine?: string },
    @Res() res: any,
  ) {
    const request: SendMessageRequest = {
      sessionId,
      content: body.content,
      messageType: body.messageType,
      attachments: body.attachments,
    };

    // 设置 SSE 响应头
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // 禁用 Nginx 缓冲
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    // 立即刷新头部
    res.flushHeaders();

    // 辅助函数：写入SSE事件并刷新
    const writeEvent = (event: any) => {
      try {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
        if (typeof res.flush === 'function') {
          res.flush();
        }
      } catch (e) {
        // 连接可能已关闭
      }
    };

    try {
      const generator = this.chatService.sendMessageStream(request, body.engine);
      
      for await (const event of generator) {
        writeEvent(event);
      }
      
      writeEvent({ type: 'done' });
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      writeEvent({ type: 'error', content: error.message || '服务器内部错误' });
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: '删除会话' })
  @ApiResponse({ status: 200, description: '删除成功' })
  async deleteSession(@Param('id') id: number) {
    await this.chatService.deleteSession(id);
    return { success: true };
  }

  @Put('sessions/:id/title')
  @ApiOperation({ summary: '更新会话标题' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateSessionTitle(
    @Param('id') id: number,
    @Body() body: { title: string },
  ) {
    await this.chatService.updateSessionTitle(id, body.title);
    return { success: true };
  }

  @Delete('sessions/:id/messages')
  @ApiOperation({ summary: '清空会话消息' })
  @ApiResponse({ status: 200, description: '清空成功' })
  async clearSessionMessages(@Param('id') id: number) {
    await this.chatService.clearSessionMessages(id);
    return { success: true };
  }

  @Post('cache/clear')
  @ApiOperation({ summary: '清除项目缓存' })
  @ApiResponse({ status: 200, description: '清除成功' })
  async clearProjectCache(@Body() body: { projectId?: number }) {
    await this.chatService.clearProjectCache(body.projectId);
    return { success: true };
  }
}