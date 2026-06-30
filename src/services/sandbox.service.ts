import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface SandboxOptions {
  codeDir: string;
  command: string;
  args?: string[];
  timeout?: number;
  memoryLimit?: string;
  cpuLimit?: number;
  networkAccess?: boolean;
  readOnly?: boolean;
}

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTime: number;
  memoryUsage?: number;
}

@Injectable()
export class SandboxService {
  private readonly logger = new Logger(SandboxService.name);
  private readonly sandboxEnabled: boolean;

  constructor(private readonly configService: ConfigService) {
    this.sandboxEnabled = this.configService.get('ai.sandbox.enabled');
  }

  async executeInSandbox(options: SandboxOptions): Promise<SandboxResult> {
    const {
      codeDir,
      command,
      args = [],
      timeout = this.configService.get('ai.sandbox.timeout'),
      memoryLimit = this.configService.get('ai.sandbox.memoryLimit'),
      cpuLimit = this.configService.get('ai.sandbox.cpuLimit'),
      networkAccess = false,
      readOnly = true,
    } = options;

    if (!this.sandboxEnabled) {
      return this.executeDirectly(command, args, timeout);
    }

    return this.executeWithBubblewrap({
      codeDir,
      command,
      args,
      timeout,
      memoryLimit,
      cpuLimit,
      networkAccess,
      readOnly,
    });
  }

  private async executeWithBubblewrap(options: SandboxOptions): Promise<SandboxResult> {
    const {
      codeDir,
      command,
      args,
      timeout,
      memoryLimit,
      cpuLimit,
      networkAccess,
      readOnly,
    } = options;

    const startTime = Date.now();

    try {
      // 构建bubblewrap命令
      const bwrapArgs = [
        '--die-with-parent',
        '--unshare-pid',
        '--unshare-net',
        '--dev', '/dev',
        '--proc', '/proc',
        '--tmpfs', '/tmp',
        `--bind', ${codeDir}, /workspace`,
        readOnly ? '--ro-bind' : '--bind', codeDir, '/workspace',
        '--chdir', '/workspace',
      ];

      // 添加网络访问控制
      if (networkAccess) {
        bwrapArgs.push('--share-net');
      }

      // 添加内存限制
      if (memoryLimit) {
        bwrapArgs.push('--setenv', 'MEMORY_LIMIT', memoryLimit);
      }

      // 添加CPU限制
      if (cpuLimit) {
        bwrapArgs.push('--setenv', 'CPU_LIMIT', cpuLimit.toString());
      }

      // 添加要执行的命令
      bwrapArgs.push(command, ...args);

      const { stdout, stderr, exitCode } = await this.executeCommand(
        'bwrap',
        bwrapArgs,
        timeout,
      );

      return {
        stdout,
        stderr,
        exitCode,
        executionTime: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(`沙盒执行失败: ${error.message}`);
      throw error;
    }
  }

  private async executeDirectly(
    command: string,
    args: string[],
    timeout: number,
  ): Promise<SandboxResult> {
    const startTime = Date.now();

    try {
      const { stdout, stderr, exitCode } = await this.executeCommand(
        command,
        args,
        timeout,
      );

      return {
        stdout,
        stderr,
        exitCode,
        executionTime: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(`直接执行失败: ${error.message}`);
      throw error;
    }
  }

  private async executeCommand(
    command: string,
    args: string[],
    timeout: number,
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve, reject) => {
      const process = spawn(command, args, {
        timeout,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      process.stdout.on('data', data => {
        stdout += data.toString();
      });

      process.stderr.on('data', data => {
        stderr += data.toString();
      });

      process.on('close', exitCode => {
        resolve({
          stdout,
          stderr,
          exitCode: exitCode || 0,
        });
      });

      process.on('error', error => {
        reject(error);
      });

      // 超时处理
      setTimeout(() => {
        process.kill('SIGTERM');
        reject(new Error(`命令执行超时: ${timeout}ms`));
      }, timeout);
    });
  }

  async executeClaudeInSandbox(
    codeDir: string,
    prompt: string,
    options: {
      model?: string;
      maxTokens?: number;
      timeout?: number;
    } = {},
  ): Promise<SandboxResult> {
    const {
      model = this.configService.get('ai.engines.claude.model'),
      maxTokens = this.configService.get('ai.engines.claude.maxTokens'),
      timeout = this.configService.get('ai.sandbox.timeout'),
    } = options;

    // 构建Claude CLI命令
    const command = 'claude';
    const args = [
      '--model', model,
      '--max-tokens', maxTokens.toString(),
      '--prompt', prompt,
    ];

    return this.executeInSandbox({
      codeDir,
      command,
      args,
      timeout,
      readOnly: true,
      networkAccess: true, // Claude CLI需要网络访问
    });
  }

  async executeCodeAnalysis(
    codeDir: string,
    analysisType: 'security' | 'performance' | 'quality' | 'structure',
  ): Promise<SandboxResult> {
    // 根据分析类型选择不同的分析工具
    const analysisCommands = {
      security: 'semgrep',
      performance: 'clinic',
      quality: 'eslint',
      structure: 'madge',
    };

    const command = analysisCommands[analysisType];
    if (!command) {
      throw new Error(`不支持的分析类型: ${analysisType}`);
    }

    return this.executeInSandbox({
      codeDir,
      command,
      args: ['--format', 'json', '.'],
      timeout: 120000, // 2分钟
      readOnly: true,
      networkAccess: false,
    });
  }

  async cleanupSandbox(): Promise<void> {
    // 清理临时沙盒文件
    try {
      await execAsync('rm -rf /tmp/sandbox_*');
      this.logger.log('沙盒清理完成');
    } catch (error) {
      this.logger.error(`沙盒清理失败: ${error.message}`);
    }
  }
}