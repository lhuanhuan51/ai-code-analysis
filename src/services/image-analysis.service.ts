import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIEngineService } from './ai-engine.service';

export interface ImageAnalysisRequest {
  imageUrl?: string;
  imageBuffer?: Buffer;
  mimeType?: string;
  prompt: string;
  context?: string;
}

export interface ImageAnalysisResponse {
  description: string;
  codeSnippets?: string[];
  suggestions?: string[];
  confidence: number;
  processingTime: number;
}

@Injectable()
export class ImageAnalysisService {
  private readonly logger = new Logger(ImageAnalysisService.name);
  private readonly visionEnabled: boolean;

  constructor(
    private readonly aiEngineService: AIEngineService,
    private readonly configService: ConfigService,
  ) {
    this.visionEnabled = this.configService.get('ai.engines.gemini.visionEnabled');
  }

  async analyzeImage(request: ImageAnalysisRequest): Promise<ImageAnalysisResponse> {
    if (!this.visionEnabled) {
      throw new Error('图片分析功能未启用');
    }

    this.logger.log('开始分析图片');

    try {
      // 准备图片数据
      let imageData: string;
      let mimeType = request.mimeType || 'image/jpeg';

      if (request.imageBuffer) {
        imageData = request.imageBuffer.toString('base64');
      } else if (request.imageUrl) {
        // 下载图片并转换为base64
        imageData = await this.downloadImageAsBase64(request.imageUrl);
      } else {
        throw new Error('必须提供图片URL或图片数据');
      }

      // 构建提示词
      const prompt = this.buildPrompt(request.prompt, request.context);

      // 调用Gemini Vision API
      const response = await this.aiEngineService.processRequest({
        prompt,
        engine: 'gemini',
        attachments: [
          {
            type: 'image',
            data: imageData,
            mimeType,
          },
        ],
        maxTokens: 1000,
      });

      // 解析响应
      const analysis = this.parseAnalysisResponse(response.content);

      this.logger.log('图片分析完成');

      return {
        description: analysis.description,
        codeSnippets: analysis.codeSnippets,
        suggestions: analysis.suggestions,
        confidence: analysis.confidence,
        processingTime: response.processingTime,
      };
    } catch (error) {
      this.logger.error(`图片分析失败: ${error.message}`);
      throw error;
    }
  }

  async analyzeScreenshotWithCode(
    screenshot: Buffer,
    codeContext: string,
    question: string,
  ): Promise<ImageAnalysisResponse> {
    const prompt = `
请分析这张截图，并结合以下代码上下文回答问题：

代码上下文：
${codeContext}

问题：${question}

请提供：
1. 截图内容的描述
2. 与代码相关的分析
3. 可能的解决方案或建议
`;

    return this.analyzeImage({
      imageBuffer: screenshot,
      mimeType: 'image/png',
      prompt,
      context: codeContext,
    });
  }

  async extractCodeFromImage(image: Buffer): Promise<string[]> {
    const prompt = `
请从这张图片中提取所有可见的代码片段。
对于每个代码片段，请提供：
1. 编程语言
2. 完整的代码内容
3. 代码的功能描述

请以JSON格式返回，例如：
{
  "codeSnippets": [
    {
      "language": "javascript",
      "code": "...",
      "description": "..."
    }
  ]
}
`;

    const response = await this.analyzeImage({
      imageBuffer: image,
      mimeType: 'image/png',
      prompt,
    });

    try {
      const parsed = JSON.parse(response.description);
      return parsed.codeSnippets?.map(s => s.code) || [];
    } catch {
      return [response.description];
    }
  }

  async analyzeUI(image: Buffer): Promise<{
    components: string[];
    layout: string;
    suggestions: string[];
  }> {
    const prompt = `
请分析这张UI截图，识别：
1. 界面组件（按钮、输入框、表格等）
2. 布局结构
3. 可用的改进建议

请以JSON格式返回：
{
  "components": ["组件列表"],
  "layout": "布局描述",
  "suggestions": ["改进建议"]
}
`;

    const response = await this.analyzeImage({
      imageBuffer: image,
      mimeType: 'image/png',
      prompt,
    });

    try {
      return JSON.parse(response.description);
    } catch {
      return {
        components: [],
        layout: response.description,
        suggestions: [],
      };
    }
  }

  private buildPrompt(prompt: string, context?: string): string {
    let fullPrompt = prompt;

    if (context) {
      fullPrompt = `
上下文信息：
${context}

问题：${prompt}
`;
    }

    return fullPrompt;
  }

  private parseAnalysisResponse(content: string): {
    description: string;
    codeSnippets: string[];
    suggestions: string[];
    confidence: number;
  } {
    try {
      // 尝试解析JSON响应
      const parsed = JSON.parse(content);
      return {
        description: parsed.description || content,
        codeSnippets: parsed.codeSnippets || [],
        suggestions: parsed.suggestions || [],
        confidence: parsed.confidence || 0.8,
      };
    } catch {
      // 如果不是JSON，返回原始内容
      return {
        description: content,
        codeSnippets: [],
        suggestions: [],
        confidence: 0.7,
      };
    }
  }

  private async downloadImageAsBase64(url: string): Promise<string> {
    // 这里实现下载图片的逻辑
    // 为示例，返回一个占位符
    throw new Error('图片下载功能待实现');
  }
}