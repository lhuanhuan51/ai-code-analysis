import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { literal } from 'sequelize';
import { ProjectMemory } from '../models/project-memory.model';
import { Project } from '../models/project.model';
import { AIEngineService } from './ai-engine.service';
import { GitService } from './git.service';

export interface MemorySummary {
  projectId: number;
  summary: string;
  keyFiles: string[];
  patterns: string[];
  issues: string[];
  lastUpdated: Date;
}

@Injectable()
export class ProjectMemoryService {
  private readonly logger = new Logger(ProjectMemoryService.name);

  constructor(
    @InjectModel(ProjectMemory)
    private memoryModel: typeof ProjectMemory,
    @InjectModel(Project)
    private projectModel: typeof Project,
    private readonly aiEngineService: AIEngineService,
    private readonly gitService: GitService,
    private readonly configService: ConfigService,
  ) {}

  async generateProjectMemory(projectId: number): Promise<MemorySummary> {
    this.logger.log(`开始生成项目记忆: ${projectId}`);

    try {
      // 获取项目信息
      const project = await this.projectModel.findByPk(projectId);
      if (!project) {
        throw new Error(`项目 ${projectId} 不存在`);
      }

      // 克隆仓库到临时目录（带缓存）
      const tempDir = `/tmp/project_${projectId}_${Date.now()}`;
      const { dir: codeDir } = await this.gitService.cloneOrGetCache(
        project.repositoryUrl,
        tempDir,
        project.defaultBranch,
        { token: project.accessToken, timeout: 60000, useMirror: true },
      );

      // 获取文件树
      const files = await this.gitService.listFiles(codeDir);

      // 分析项目结构
      const structureAnalysis = await this.analyzeProjectStructure(files);

      // 生成摘要
      const summary = await this.generateSummary(project, files, structureAnalysis);

      // 保存记忆
      await this.saveMemory(projectId, 'summary', summary, []);

      // 更新项目记忆摘要
      await this.projectModel.update(
        { memorySummary: summary, lastScanAt: new Date() },
        { where: { id: projectId } },
      );

      this.logger.log(`项目记忆生成完成: ${projectId}`);

      return {
        projectId,
        summary,
        keyFiles: structureAnalysis.keyFiles,
        patterns: structureAnalysis.patterns,
        issues: structureAnalysis.issues,
        lastUpdated: new Date(),
      };
    } catch (error) {
      this.logger.error(`项目记忆生成失败: ${error.message}`);
      throw error;
    }
  }

  private async analyzeProjectStructure(files: any[]): Promise<{
    keyFiles: string[];
    patterns: string[];
    issues: string[];
    languages: string[];
    frameworks: string[];
  }> {
    const keyFiles: string[] = [];
    const patterns: string[] = [];
    const issues: string[] = [];
    const languages = new Set<string>();
    const frameworks = new Set<string>();

    // 分析文件类型
    for (const file of files) {
      if (file.type !== 'blob') continue;

      const ext = file.path.split('.').pop()?.toLowerCase();
      if (ext) {
        languages.add(this.getLanguageFromExtension(ext));
      }

      // 识别关键文件
      if (this.isKeyFile(file.path)) {
        keyFiles.push(file.path);
      }

      // 识别框架
      if (file.path.includes('package.json')) {
        try {
          const content = JSON.parse(file.content);
          if (content.dependencies) {
            Object.keys(content.dependencies).forEach(dep => {
              if (this.isFramework(dep)) {
                frameworks.add(dep);
              }
            });
          }
        } catch (e) {
          // 忽略解析错误
        }
      }
    }

    // 分析代码模式
    patterns.push(...this.detectPatterns(files));

    // 检测潜在问题
    issues.push(...this.detectIssues(files));

    return {
      keyFiles,
      patterns,
      issues,
      languages: Array.from(languages),
      frameworks: Array.from(frameworks),
    };
  }

  private async generateSummary(
    project: Project,
    files: any[],
    analysis: any,
  ): Promise<string> {
    const prompt = `
请为以下项目生成一个简洁的技术摘要：

项目名称: ${project.name}
项目描述: ${project.description || '无'}
仓库URL: ${project.repositoryUrl}

项目统计:
- 总文件数: ${files.length}
- 主要语言: ${analysis.languages.join(', ')}
- 使用框架: ${analysis.frameworks.join(', ')}

关键文件:
${analysis.keyFiles.map(f => `- ${f}`).join('\n')}

代码模式:
${analysis.patterns.map(p => `- ${p}`).join('\n')}

潜在问题:
${analysis.issues.map(i => `- ${i}`).join('\n')}

请用中文生成一个200-300字的摘要，包括：
1. 项目的主要功能和用途
2. 技术架构特点
3. 代码组织方式
4. 需要关注的问题
`;

    const response = await this.aiEngineService.processRequest({
      prompt,
      engine: 'mimo',
      maxTokens: 500,
    });

    return response.content;
  }

  private async saveMemory(
    projectId: number,
    memoryType: string,
    content: string,
    relatedFiles: string[],
  ): Promise<void> {
    await this.memoryModel.create({
      projectId,
      memoryType,
      content,
      relatedFiles,
      importanceScore: 0.8,
    });
  }

  async getProjectMemories(projectId: number): Promise<ProjectMemory[]> {
    return this.memoryModel.findAll({
      where: { projectId },
      order: [['importanceScore', 'DESC'], ['createdAt', 'DESC']],
    });
  }

  async searchMemories(projectId: number, query: string): Promise<ProjectMemory[]> {
    // 使用AI进行语义搜索
    const prompt = `
请分析以下查询，并找出最相关的项目记忆：

查询: ${query}

请返回相关记忆的ID列表，用逗号分隔。
`;

    const response = await this.aiEngineService.processRequest({
      prompt,
      engine: 'mimo',
      maxTokens: 100,
    });

    // 解析响应获取相关记忆ID
    const memoryIds = response.content
      .split(',')
      .map(id => parseInt(id.trim()))
      .filter(id => !isNaN(id));

    if (memoryIds.length === 0) {
      return [];
    }

    return this.memoryModel.findAll({
      where: {
        projectId,
        id: memoryIds,
      },
    });
  }

  async updateMemoryImportance(memoryId: number, score: number): Promise<void> {
    await this.memoryModel.update(
      { importanceScore: score },
      { where: { id: memoryId } },
    );
  }

  async incrementMemoryAccess(memoryId: number): Promise<void> {
    await this.memoryModel.update(
      {
        accessCount: literal('access_count + 1'),
        lastAccessedAt: new Date(),
      },
      { where: { id: memoryId } },
    );
  }

  private isKeyFile(path: string): boolean {
    const keyFilePatterns = [
      'package.json',
      'tsconfig.json',
      'README.md',
      'Dockerfile',
      'docker-compose.yml',
      '.env.example',
      'src/index.ts',
      'src/main.ts',
      'src/app.ts',
      'src/server.ts',
    ];

    return keyFilePatterns.some(pattern => path.includes(pattern));
  }

  private isFramework(dep: string): boolean {
    const frameworks = [
      'react', 'vue', 'angular', 'next', 'nuxt', 'nest', 'express', 'koa', 'fastify',
      'sequelize', 'typeorm', 'prisma', 'mongoose',
      'jest', 'mocha', 'chai', 'cypress',
      'webpack', 'vite', 'rollup', 'esbuild',
    ];

    return frameworks.some(f => dep.toLowerCase().includes(f));
  }

  private getLanguageFromExtension(ext: string): string {
    const languageMap: Record<string, string> = {
      ts: 'TypeScript',
      tsx: 'TypeScript React',
      js: 'JavaScript',
      jsx: 'JavaScript React',
      py: 'Python',
      java: 'Java',
      go: 'Go',
      rs: 'Rust',
      rb: 'Ruby',
      php: 'PHP',
      cs: 'C#',
      cpp: 'C++',
      c: 'C',
      swift: 'Swift',
      kt: 'Kotlin',
    };

    return languageMap[ext] || ext;
  }

  private detectPatterns(files: any[]): string[] {
    const patterns: string[] = [];

    // 检测设计模式
    const fileContents = files.filter(f => f.type === 'blob').map(f => f.content).join('\n');

    if (fileContents.includes('class ') && fileContents.includes('extends ')) {
      patterns.push('使用了面向对象编程和继承');
    }

    if (fileContents.includes('interface ') || fileContents.includes('type ')) {
      patterns.push('使用了TypeScript类型系统');
    }

    if (fileContents.includes('async ') || fileContents.includes('await ')) {
      patterns.push('使用了异步编程模式');
    }

    if (fileContents.includes('Observable') || fileContents.includes('subscribe')) {
      patterns.push('使用了响应式编程模式');
    }

    return patterns;
  }

  private detectIssues(files: any[]): string[] {
    const issues: string[] = [];

    // 检测潜在问题
    const fileContents = files.filter(f => f.type === 'blob').map(f => f.content).join('\n');

    if (fileContents.includes('console.log')) {
      issues.push('存在console.log调试语句');
    }

    if (fileContents.includes('TODO') || fileContents.includes('FIXME')) {
      issues.push('存在待处理的TODO/FIXME注释');
    }

    if (fileContents.includes('password') && fileContents.includes('=')) {
      issues.push('可能存在硬编码的密码');
    }

    if (fileContents.includes('secret') && fileContents.includes('=')) {
      issues.push('可能存在硬编码的密钥');
    }

    return issues;
  }
}