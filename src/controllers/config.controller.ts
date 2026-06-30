import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AppConfigService, ProjectConfig, UserConfig } from '../services/config.service';

@ApiTags('config')
@Controller('api/config')
export class ConfigController {
  constructor(
    private readonly configService: AppConfigService,
    private readonly nestConfigService: ConfigService,
  ) {}

  // 项目配置管理
  @Get('projects')
  @ApiOperation({ summary: '获取所有项目配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async listProjectConfigs(): Promise<ProjectConfig[]> {
    return this.configService.listProjectConfigs();
  }

  @Get('projects/:id')
  @ApiOperation({ summary: '获取项目配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getProjectConfig(@Param('id') id: number): Promise<ProjectConfig> {
    return this.configService.getProjectConfig(id);
  }

  @Post('projects')
  @ApiOperation({ summary: '创建项目配置' })
  @ApiResponse({ status: 201, description: '创建成功' })
  async createProjectConfig(
    @Body() config: Omit<ProjectConfig, 'id'>,
  ): Promise<ProjectConfig> {
    return this.configService.createProjectConfig(config);
  }

  @Put('projects/:id')
  @ApiOperation({ summary: '更新项目配置' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateProjectConfig(
    @Param('id') id: number,
    @Body() config: Partial<ProjectConfig>,
  ): Promise<{ success: boolean; message: string }> {
    await this.configService.updateProjectConfig(id, config);
    return { success: true, message: '项目配置已更新' };
  }

  @Delete('projects/:id')
  @ApiOperation({ summary: '删除项目配置' })
  @ApiResponse({ status: 200, description: '删除成功' })
  async deleteProjectConfig(@Param('id') id: number): Promise<{ success: boolean; message: string }> {
    await this.configService.deleteProjectConfig(id);
    return { success: true, message: '项目已成功删除' };
  }

  // 用户配置管理
  @Get('users/:id')
  @ApiOperation({ summary: '获取用户配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getUserConfig(@Param('id') id: number): Promise<UserConfig> {
    return this.configService.getUserConfig(id);
  }

  @Put('users/:id')
  @ApiOperation({ summary: '更新用户配置' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateUserConfig(
    @Param('id') id: number,
    @Body() config: Partial<UserConfig>,
  ): Promise<{ success: boolean; message: string }> {
    await this.configService.updateUserConfig(id, config);
    return { success: true, message: '用户配置已更新' };
  }

  // 系统配置
  @Get('system')
  @ApiOperation({ summary: '获取系统配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getSystemConfig(): Promise<object> {
    return this.configService.getSystemConfig();
  }

  @Get('deploy-mode')
  @ApiOperation({ summary: '获取部署模式' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getDeployMode(): Promise<{ mode: string }> {
    const mode = await this.configService.getDeployMode();
    return { mode };
  }

  // Token管理
  @Post('resolve-token')
  @ApiOperation({ summary: '解析Token' })
  @ApiResponse({ status: 200, description: '解析成功' })
  async resolveToken(
    @Body() body: { projectId: number; userId?: number; requestToken?: string },
  ): Promise<{ token: string }> {
    const token = await this.configService.resolveToken(
      body.projectId,
      body.userId,
      body.requestToken,
    );
    return { token };
  }

  // Debug: 查看AI引擎配置（仅开发环境）
  @Get('debug/ai-engines')
  @ApiOperation({ summary: '调试：查看AI引擎配置' })
  async debugAIEngines() {
    const engines = this.nestConfigService.get('ai.engines');
    const result: any = {};
    for (const [name, config] of Object.entries(engines || {})) {
      const c = config as any;
      result[name] = {
        enabled: c.enabled,
        apiKey: c.apiKey ? `${c.apiKey.substring(0, 8)}...` : '空',
        apiKeyLength: c.apiKey?.length || 0,
        model: c.model,
        baseUrl: c.baseUrl,
      };
    }
    return {
      engines: result,
      defaultEngine: this.nestConfigService.get('ai.defaultEngine'),
      envMimoKey: process.env.MIMO_API_KEY ? `${process.env.MIMO_API_KEY.substring(0, 8)}...` : '空',
      envMimoEnabled: process.env.MIMO_ENABLED,
      envMimoModel: process.env.MIMO_MODEL,
      envMimoBaseUrl: process.env.MIMO_BASE_URL,
    };
  }
}