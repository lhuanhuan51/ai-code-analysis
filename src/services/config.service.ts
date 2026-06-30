import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { Project } from '../models/project.model';
import { User } from '../models/user.model';

export interface ProjectConfig {
  id: number;
  name: string;
  repositoryUrl: string;
  defaultBranch: string;
  accessToken?: string;
  additionalDirs?: string[];
  config?: object;
}

export interface UserConfig {
  id: number;
  username: string;
  email: string;
  role: string;
  apiToken?: string;
}

@Injectable()
export class AppConfigService {
  private readonly logger = new Logger(AppConfigService.name);

  constructor(
    @InjectModel(Project)
    private projectModel: typeof Project,
    @InjectModel(User)
    private userModel: typeof User,
    private readonly configService: NestConfigService,
  ) {}

  // 项目配置管理
  async getProjectConfig(projectId: number): Promise<ProjectConfig> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) {
      throw new Error(`项目 ${projectId} 不存在`);
    }

    return {
      id: project.id,
      name: project.name,
      repositoryUrl: project.repositoryUrl,
      defaultBranch: project.defaultBranch,
      accessToken: project.accessToken,
      additionalDirs: project.additionalDirs,
      config: project.config,
    };
  }

  async updateProjectConfig(projectId: number, config: Partial<ProjectConfig>): Promise<void> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) {
      throw new Error(`项目 ${projectId} 不存在`);
    }

    await this.projectModel.update(config, { where: { id: projectId } });
    this.logger.log(`项目配置已更新: ${projectId}`);
  }

  async listProjectConfigs(): Promise<ProjectConfig[]> {
    const projects = await this.projectModel.findAll({
      where: { status: 'active' },
      order: [['name', 'ASC']],
    });

    return projects.map(project => ({
      id: project.id,
      name: project.name,
      repositoryUrl: project.repositoryUrl,
      defaultBranch: project.defaultBranch,
      accessToken: project.accessToken,
      additionalDirs: project.additionalDirs,
      config: project.config,
    }));
  }

  async createProjectConfig(config: Omit<ProjectConfig, 'id'>): Promise<ProjectConfig> {
    const project = await this.projectModel.create(config);
    this.logger.log(`项目配置已创建: ${project.name}`);

    return {
      id: project.id,
      name: project.name,
      repositoryUrl: project.repositoryUrl,
      defaultBranch: project.defaultBranch,
      accessToken: project.accessToken,
      additionalDirs: project.additionalDirs,
      config: project.config,
    };
  }

  async deleteProjectConfig(projectId: number): Promise<void> {
    const project = await this.projectModel.findByPk(projectId);
    if (!project) {
      throw new Error(`项目 ${projectId} 不存在`);
    }

    await this.projectModel.update(
      { status: 'archived' },
      { where: { id: projectId } },
    );
    this.logger.log(`项目配置已归档: ${projectId}`);
  }

  // 用户配置管理
  async getUserConfig(userId: number): Promise<UserConfig> {
    const user = await this.userModel.findByPk(userId);
    if (!user) {
      throw new Error(`用户 ${userId} 不存在`);
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      apiToken: user.apiToken,
    };
  }

  async updateUserConfig(userId: number, config: Partial<UserConfig>): Promise<void> {
    const user = await this.userModel.findByPk(userId);
    if (!user) {
      throw new Error(`用户 ${userId} 不存在`);
    }

    await this.userModel.update(config, { where: { id: userId } });
    this.logger.log(`用户配置已更新: ${userId}`);
  }

  // Token优先级管理
  async resolveToken(
    projectId: number,
    userId?: number,
    requestToken?: string,
  ): Promise<string> {
    // 1. 接口传入token
    if (requestToken) {
      return requestToken;
    }

    // 2. 用户数据库token
    if (userId) {
      const user = await this.userModel.findByPk(userId);
      if (user?.apiToken) {
        return user.apiToken;
      }
    }

    // 3. 项目配置token
    const project = await this.projectModel.findByPk(projectId);
    if (project?.accessToken) {
      return project.accessToken;
    }

    // 4. 内置Exchange token
    return this.configService.get('gitlab.privateToken') || '';
  }

  // 系统配置
  getSystemConfig(): object {
    return {
      app: this.configService.get('app'),
      ai: this.configService.get('ai'),
      database: {
        host: this.configService.get('database.host'),
        port: this.configService.get('database.port'),
        database: this.configService.get('database.database'),
      },
    };
  }

  async getDeployMode(): Promise<string> {
    return this.configService.get('app.deployMode') || 'STANDARD';
  }

  async isMcpOnlyMode(): Promise<boolean> {
    const mode = await this.getDeployMode();
    return mode === 'MCP_ONLY';
  }
}