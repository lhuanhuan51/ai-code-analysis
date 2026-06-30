import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { Op } from 'sequelize';
import { User } from '../models/user.model';
import { ApprovalRequest } from '../models/approval-request.model';
import * as bcrypt from 'bcrypt';

export interface JwtPayload {
  sub: number;
  username: string;
  email: string;
  role: string;
}

export interface LoginResponse {
  accessToken: string;
  user: {
    id: number;
    username: string;
    email: string;
    role: string;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User)
    private userModel: typeof User,
    @InjectModel(ApprovalRequest)
    private approvalModel: typeof ApprovalRequest,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userModel.findOne({
      where: { email, status: 'active' },
    });

    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    };

    // 更新最后登录时间
    await this.userModel.update(
      { lastLoginAt: new Date() },
      { where: { id: user.id } },
    );

    this.logger.log(`用户登录成功: ${user.username}`);

    return {
      accessToken: this.jwtService.sign(payload),
      user,
    };
  }

  async register(userData: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<LoginResponse> {
    // 检查用户是否已存在
    const existingUser = await this.userModel.findOne({
      where: {
        [Op.or]: [{ email: userData.email }, { username: userData.username }],
      },
    });

    if (existingUser) {
      throw new UnauthorizedException('用户名或邮箱已存在');
    }

    // 加密密码
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(userData.password, salt);

    // 创建用户
    const user = await this.userModel.create({
      username: userData.username,
      email: userData.email,
      passwordHash,
      displayName: userData.displayName || userData.username,
      role: 'user',
      status: 'active',
    });

    this.logger.log(`用户注册成功: ${user.username}`);

    return this.login(userData.email, userData.password);
  }

  async validateToken(token: string): Promise<JwtPayload> {
    try {
      const payload = this.jwtService.verify(token);
      return payload;
    } catch (error) {
      throw new UnauthorizedException('无效的token');
    }
  }

  async validateApiToken(apiToken: string): Promise<User> {
    const user = await this.userModel.findOne({
      where: { apiToken, status: 'active' },
    });

    if (!user) {
      throw new UnauthorizedException('无效的API token');
    }

    return user;
  }

  async generateApiToken(userId: number): Promise<string> {
    const token = this.generateRandomToken();
    
    await this.userModel.update(
      { apiToken: token },
      { where: { id: userId } },
    );

    this.logger.log(`API token已生成: ${userId}`);
    return token;
  }

  async revokeApiToken(userId: number): Promise<void> {
    await this.userModel.update(
      { apiToken: null },
      { where: { id: userId } },
    );
    this.logger.log(`API token已撤销: ${userId}`);
  }

  // 权限审批相关
  async requestProjectAccess(
    userId: number,
    projectId: number,
    reason: string,
  ): Promise<ApprovalRequest> {
    const request = await this.approvalModel.create({
      userId,
      projectId,
      requestType: 'access',
      reason,
      status: 'pending',
    });

    this.logger.log(`权限申请已提交: 用户${userId} -> 项目${projectId}`);
    return request;
  }

  async approveRequest(
    requestId: number,
    approverId: number,
    comment: string,
  ): Promise<void> {
    const request = await this.approvalModel.findByPk(requestId);
    if (!request) {
      throw new Error(`审批请求 ${requestId} 不存在`);
    }

    await this.approvalModel.update(
      {
        status: 'approved',
        approverId,
        approvalComment: comment,
        approvedAt: new Date(),
      },
      { where: { id: requestId } },
    );

    this.logger.log(`权限申请已批准: ${requestId}`);
  }

  async rejectRequest(
    requestId: number,
    approverId: number,
    comment: string,
  ): Promise<void> {
    const request = await this.approvalModel.findByPk(requestId);
    if (!request) {
      throw new Error(`审批请求 ${requestId} 不存在`);
    }

    await this.approvalModel.update(
      {
        status: 'rejected',
        approverId,
        approvalComment: comment,
      },
      { where: { id: requestId } },
    );

    this.logger.log(`权限申请已拒绝: ${requestId}`);
  }

  async getPendingRequests(projectId?: number): Promise<ApprovalRequest[]> {
    const where: any = { status: 'pending' };
    if (projectId) {
      where.projectId = projectId;
    }

    return this.approvalModel.findAll({
      where,
      order: [['createdAt', 'DESC']],
    });
  }

  async checkProjectAccess(userId: number, projectId: number): Promise<boolean> {
    // 检查用户是否有项目访问权限
    const user = await this.userModel.findByPk(userId);
    if (!user) {
      return false;
    }

    // 管理员有所有权限
    if (user.role === 'admin') {
      return true;
    }

    // 检查是否有已批准的权限申请
    const approvedRequest = await this.approvalModel.findOne({
      where: {
        userId,
        projectId,
        status: 'approved',
        [Op.or]: [
          { expiresAt: null },
          { expiresAt: { [Op.gt]: new Date() } },
        ],
      },
    });

    return !!approvedRequest;
  }

  private generateRandomToken(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}