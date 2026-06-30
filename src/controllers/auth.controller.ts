import { Controller, Post, Get, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService, LoginResponse } from '../services/auth.service';
import { AuthGuard } from '../guards/auth.guard';

@ApiTags('auth')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: '用户登录' })
  @ApiResponse({ status: 200, description: '登录成功' })
  async login(
    @Body() body: { email: string; password: string },
  ): Promise<LoginResponse> {
    return this.authService.login(body.email, body.password);
  }

  @Post('register')
  @ApiOperation({ summary: '用户注册' })
  @ApiResponse({ status: 201, description: '注册成功' })
  async register(
    @Body()
    body: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
    },
  ): Promise<LoginResponse> {
    return this.authService.register(body);
  }

  @Get('profile')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取用户信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getProfile(@Query('token') token: string) {
    const payload = await this.authService.validateToken(token);
    return payload;
  }

  @Post('generate-api-token')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '生成API Token' })
  @ApiResponse({ status: 200, description: '生成成功' })
  async generateApiToken(@Body() body: { userId: number }) {
    const token = await this.authService.generateApiToken(body.userId);
    return { token };
  }

  @Post('revoke-api-token')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '撤销API Token' })
  @ApiResponse({ status: 200, description: '撤销成功' })
  async revokeApiToken(@Body() body: { userId: number }) {
    await this.authService.revokeApiToken(body.userId);
    return { message: 'API Token已撤销' };
  }

  // 权限审批相关
  @Post('request-access')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '申请项目访问权限' })
  @ApiResponse({ status: 201, description: '申请已提交' })
  async requestAccess(
    @Body() body: { userId: number; projectId: number; reason: string },
  ) {
    const request = await this.authService.requestProjectAccess(
      body.userId,
      body.projectId,
      body.reason,
    );
    return request;
  }

  @Post('approve-request')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '批准权限申请' })
  @ApiResponse({ status: 200, description: '已批准' })
  async approveRequest(
    @Body() body: { requestId: number; approverId: number; comment: string },
  ) {
    await this.authService.approveRequest(
      body.requestId,
      body.approverId,
      body.comment,
    );
    return { message: '权限申请已批准' };
  }

  @Post('reject-request')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '拒绝权限申请' })
  @ApiResponse({ status: 200, description: '已拒绝' })
  async rejectRequest(
    @Body() body: { requestId: number; approverId: number; comment: string },
  ) {
    await this.authService.rejectRequest(
      body.requestId,
      body.approverId,
      body.comment,
    );
    return { message: '权限申请已拒绝' };
  }

  @Get('pending-requests')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取待审批请求' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getPendingRequests(@Query('projectId') projectId?: number) {
    return this.authService.getPendingRequests(projectId);
  }

  @Get('check-access')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '检查项目访问权限' })
  @ApiResponse({ status: 200, description: '检查成功' })
  async checkAccess(
    @Query('userId') userId: number,
    @Query('projectId') projectId: number,
  ) {
    const hasAccess = await this.authService.checkProjectAccess(userId, projectId);
    return { hasAccess };
  }
}