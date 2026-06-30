import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { GitService } from '../services/git.service';
import { AppConfigService } from '../services/config.service';

@ApiTags('git-repos')
@Controller('api/git-repos')
export class GitReposController {
  constructor(
    private readonly gitService: GitService,
    private readonly configService: AppConfigService,
  ) {}

  @Get(':projectId/files')
  @ApiOperation({ summary: '获取项目文件列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getProjectFiles(
    @Param('projectId') projectId: number,
    @Query('ref') ref?: string,
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: ref || config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 获取文件列表
    return this.gitService.listFiles(tempDir, ref || config.defaultBranch);
  }

  @Get(':projectId/file')
  @ApiOperation({ summary: '获取文件内容' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getFileContent(
    @Param('projectId') projectId: number,
    @Query('path') path: string,
    @Query('ref') ref?: string,
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: ref || config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 读取文件内容
    const content = await this.gitService.readFile(tempDir, path, ref || config.defaultBranch);
    
    return {
      path,
      content,
      ref: ref || config.defaultBranch,
    };
  }

  @Get(':projectId/tree')
  @ApiOperation({ summary: '获取文件树' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getFileTree(
    @Param('projectId') projectId: number,
    @Query('ref') ref?: string,
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: ref || config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 获取文件树
    return this.gitService.getFileTree(tempDir, ref || config.defaultBranch);
  }

  @Get(':projectId/commits')
  @ApiOperation({ summary: '获取提交历史' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getCommitHistory(
    @Param('projectId') projectId: number,
    @Query('depth') depth?: number,
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 获取提交历史
    return this.gitService.getCommitHistory(tempDir, depth || 10);
  }

  @Get(':projectId/diff')
  @ApiOperation({ summary: '获取文件差异' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getDiff(
    @Param('projectId') projectId: number,
    @Query('oldRef') oldRef: string,
    @Query('newRef') newRef: string,
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 获取差异
    return this.gitService.getDiff(tempDir, oldRef, newRef);
  }

  @Get(':projectId/info')
  @ApiOperation({ summary: '获取仓库信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getRepositoryInfo(@Param('projectId') projectId: number) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    // 克隆仓库
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: config.defaultBranch,
      token: await this.configService.resolveToken(projectId),
    });

    // 获取仓库信息
    return this.gitService.getRepositoryInfo(tempDir);
  }

  @Post(':projectId/clone')
  @ApiOperation({ summary: '克隆仓库' })
  @ApiResponse({ status: 200, description: '克隆成功' })
  async cloneRepository(
    @Param('projectId') projectId: number,
    @Body() body: { branch?: string; depth?: number },
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    await this.gitService.cloneRepository({
      url: config.repositoryUrl,
      dir: tempDir,
      branch: body.branch || config.defaultBranch,
      depth: body.depth || 1,
      token: await this.configService.resolveToken(projectId),
    });

    return { message: '仓库克隆成功', path: tempDir };
  }

  @Post(':projectId/pull')
  @ApiOperation({ summary: '拉取更新' })
  @ApiResponse({ status: 200, description: '拉取成功' })
  async pullUpdates(
    @Param('projectId') projectId: number,
    @Body() body: { remote?: string; branch?: string },
  ) {
    const config = await this.configService.getProjectConfig(projectId);
    const tempDir = `/tmp/project_${projectId}`;
    
    await this.gitService.pull(
      tempDir,
      body.remote || 'origin',
      body.branch || config.defaultBranch,
    );

    return { message: '更新拉取成功' };
  }

  @Post(':projectId/checkout')
  @ApiOperation({ summary: '切换分支' })
  @ApiResponse({ status: 200, description: '切换成功' })
  async checkout(
    @Param('projectId') projectId: number,
    @Body() body: { ref: string },
  ) {
    const tempDir = `/tmp/project_${projectId}`;
    
    await this.gitService.checkout(tempDir, body.ref);

    return { message: `已切换到 ${body.ref}` };
  }
}