import { Controller, Post, Get, Body, Param, Query, Res, Sse, MessageEvent } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { Observable, interval, map } from 'rxjs';
import { AIEngineService, AIRequest, AIResponse } from '../services/ai-engine.service';
import { ProjectMemoryService } from '../services/project-memory.service';

@ApiTags('ai-analysis')
@Controller('api/ai-analysis')
export class AIAnalysisController {
  constructor(
    private readonly aiEngineService: AIEngineService,
    private readonly projectMemoryService: ProjectMemoryService,
  ) {}

  @Post('analyze')
  @ApiOperation({ summary: '分析代码' })
  @ApiResponse({ status: 200, description: '分析成功' })
  async analyzeCode(@Body() request: AIRequest): Promise<AIResponse> {
    return this.aiEngineService.processRequest(request);
  }

  @Post('analyze-stream')
  @ApiOperation({ summary: '流式分析代码' })
  @ApiResponse({ status: 200, description: '流式分析成功' })
  @Sse('analyze-stream')
  analyzeCodeStream(@Body() request: AIRequest): Observable<MessageEvent> {
    return this.aiEngineService.processStreamRequest(request).pipe(
      map(response => ({
        data: response,
        type: 'message',
        id: Date.now().toString(),
      })),
    );
  }

  @Post('analyze-with-memory')
  @ApiOperation({ summary: '结合项目记忆分析代码' })
  @ApiResponse({ status: 200, description: '分析成功' })
  async analyzeWithMemory(
    @Body() request: AIRequest & { projectId: number },
  ): Promise<AIResponse> {
    // 获取项目记忆
    const memories = await this.projectMemoryService.getProjectMemories(request.projectId);
    const memoryContext = memories
      .map(m => m.content)
      .join('\n\n')
      .substring(0, 3000);

    // 添加记忆上下文
    const enrichedRequest: AIRequest = {
      ...request,
      context: `${memoryContext}\n\n${request.context || ''}`,
    };

    return this.aiEngineService.processRequest(enrichedRequest);
  }

  @Post('analyze-multiple')
  @ApiOperation({ summary: '多仓联合分析' })
  @ApiResponse({ status: 200, description: '分析成功' })
  async analyzeMultipleRepositories(
    @Body() request: { prompt: string; projectIds: number[]; engine?: string },
  ): Promise<AIResponse> {
    // 获取多个项目的记忆
    const allMemories: string[] = [];
    
    for (const projectId of request.projectIds) {
      const memories = await this.projectMemoryService.getProjectMemories(projectId);
      const memoryContext = memories
        .map(m => m.content)
        .join('\n\n')
        .substring(0, 1000);
      allMemories.push(`项目 ${projectId}:\n${memoryContext}`);
    }

    const combinedContext = allMemories.join('\n\n---\n\n');

    return this.aiEngineService.processRequest({
      prompt: request.prompt,
      context: combinedContext,
      engine: request.engine,
    });
  }

  @Post('analyze-image')
  @ApiOperation({ summary: '图片分析' })
  @ApiResponse({ status: 200, description: '分析成功' })
  async analyzeImage(
    @Body() request: { imageUrl?: string; imageBase64?: string; prompt: string },
  ): Promise<AIResponse> {
    const attachments = [];
    
    if (request.imageUrl) {
      attachments.push({
        type: 'image' as const,
        data: request.imageUrl,
        mimeType: 'image/jpeg',
      });
    } else if (request.imageBase64) {
      attachments.push({
        type: 'image' as const,
        data: request.imageBase64,
        mimeType: 'image/png',
      });
    }

    return this.aiEngineService.processRequest({
      prompt: request.prompt,
      attachments,
      engine: 'gemini',
    });
  }

  @Get('engines')
  @ApiOperation({ summary: '获取可用AI引擎' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getAvailableEngines(): string[] {
    return this.aiEngineService.getAvailableEngines();
  }

  @Get('engines/:name/config')
  @ApiOperation({ summary: '获取AI引擎配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  getEngineConfig(@Param('name') name: string): any {
    return this.aiEngineService.getEngineConfig(name);
  }

  @Post('smart-match')
  @ApiOperation({ summary: 'AI智能匹配仓库' })
  @ApiResponse({ status: 200, description: '匹配成功' })
  async smartMatch(
    @Body() request: { description: string; projectIds: number[] },
  ): Promise<{ projectId: number; score: number; reason: string }[]> {
    // 获取所有项目记忆
    const projectScores: { projectId: number; score: number; reason: string }[] = [];

    for (const projectId of request.projectIds) {
      const memories = await this.projectMemoryService.getProjectMemories(projectId);
      const memoryContent = memories.map(m => m.content).join('\n');

      // 使用AI计算匹配分数
      const aiResponse = await this.aiEngineService.processRequest({
        prompt: `
请评估以下项目与用户需求的匹配度：

用户需求：${request.description}

项目信息：
${memoryContent}

请返回JSON格式：
{
  "score": 0-100的匹配分数,
  "reason": "匹配原因"
}
`,
        engine: 'mimo',
        maxTokens: 200,
      });

      try {
        const result = JSON.parse(aiResponse.content);
        projectScores.push({
          projectId,
          score: result.score || 0,
          reason: result.reason || '',
        });
      } catch {
        projectScores.push({
          projectId,
          score: 0,
          reason: '无法解析匹配结果',
        });
      }
    }

    // 按分数排序
    return projectScores.sort((a, b) => b.score - a.score);
  }
}