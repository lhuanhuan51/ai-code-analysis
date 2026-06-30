import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import git from 'isomorphic-git';
import * as fs from 'fs';
import http from 'isomorphic-git/http/node';
import axios from 'axios';
import type { GitHttpResponse, GitHttpRequest } from 'isomorphic-git';

export interface GitCloneOptions {
  url: string;
  dir: string;
  branch?: string;
  depth?: number;
  token?: string;
  timeout?: number;
  proxy?: string;
  useMirror?: boolean;
}

export interface GitFile {
  path: string;
  content: string;
  type: 'blob' | 'tree';
  size?: number;
}

@Injectable()
export class GitService {
  private readonly logger = new Logger(GitService.name);
  private readonly DEFAULT_TIMEOUT = 60000; // 60秒超时（GitHub连接较慢）
  private readonly CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 1天缓存过期时间
  // 镜像源配置：format为'url'表示前缀+完整URL，'replace'表示替换github.com前缀
  private readonly GITHUB_MIRRORS = [
    { prefix: 'https://ghproxy.com/', format: 'url' },
    { prefix: 'https://mirror.ghproxy.com/', format: 'url' },
    { prefix: 'https://gitclone.com/', format: 'replace' },
    { prefix: 'https://gh-proxy.com/', format: 'url' },
  ];

  private readonly proxyUrl: string | undefined;
  // 内存缓存: key -> { dir, clonedAt }
  private readonly repoCache: Map<string, { dir: string; clonedAt: number }> = new Map();

  constructor(private readonly configService: ConfigService) {
    this.proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.GIT_PROXY;
    if (this.proxyUrl) {
      this.logger.log(`Git代理配置: ${this.proxyUrl}`);
    }
  }

  /**
   * 生成缓存键
   */
  private getCacheKey(url: string, branch?: string): string {
    return `${url}_${branch || 'default'}`;
  }

  /**
   * 检查缓存是否有效（1天内）
   */
  private isCacheValid(entry: { dir: string; clonedAt: number }): boolean {
    if (!entry) return false;
    const age = Date.now() - entry.clonedAt;
    if (age > this.CACHE_TTL_MS) {
      this.logger.log(`缓存已过期 (${Math.round(age / 3600000)}小时前)`);
      return false;
    }
    // 检查目录是否存在
    if (!fs.existsSync(entry.dir) || !fs.existsSync(`${entry.dir}/.git`)) {
      this.logger.log('缓存目录不存在或.git缺失');
      return false;
    }
    return true;
  }

  /**
   * 带缓存的克隆：如果缓存有效则跳过clone，否则执行clone并缓存
   * 返回 { dir, fromCache } 告知调用方是否使用了缓存
   */
  async cloneOrGetCache(
    url: string,
    dir: string,
    branch?: string,
    options?: { depth?: number; token?: string; timeout?: number; useMirror?: boolean },
  ): Promise<{ dir: string; fromCache: boolean }> {
    const cacheKey = this.getCacheKey(url, branch);
    const cached = this.repoCache.get(cacheKey);

    if (cached && this.isCacheValid(cached)) {
      this.logger.log(`缓存命中: ${url} -> ${cached.dir} (${Math.round((Date.now() - cached.clonedAt) / 60000)}分钟前)`);
      return { dir: cached.dir, fromCache: true };
    }

    // 缓存未命中，执行克隆
    this.logger.log(`缓存未命中，开始克隆: ${url}`);
    await this.cloneRepository({
      url,
      dir,
      branch,
      depth: options?.depth,
      token: options?.token,
      timeout: options?.timeout,
      useMirror: options?.useMirror,
    });

    // 存入缓存
    this.repoCache.set(cacheKey, { dir, clonedAt: Date.now() });
    this.logger.log(`已缓存仓库: ${url} -> ${dir}`);
    return { dir, fromCache: false };
  }

  /**
   * 清除指定项目的缓存
   */
  clearCache(url?: string): void {
    if (url) {
      for (const [key] of this.repoCache) {
        if (key.startsWith(url)) {
          this.repoCache.delete(key);
        }
      }
    } else {
      this.repoCache.clear();
    }
  }

  // 创建支持代理的http模块（通过环境变量让node原生http走代理）
  private createHttpWithProxy() {
    if (!this.proxyUrl) {
      return http;
    }

    // 通过设置环境变量让node的http/https模块走代理
    const proxyUrl = new URL(this.proxyUrl);
    const isHttpsProxy = proxyUrl.protocol === 'https:';
    const proxyHost = proxyUrl.hostname;
    const proxyPort = parseInt(proxyUrl.port || (isHttpsProxy ? '443' : '80'));

    return {
      request: async (req: GitHttpRequest): Promise<GitHttpResponse> => {
        const https = require('https');
        const httpModule = require('http');
        const { URL } = require('url');

        return new Promise((resolve, reject) => {
          const targetUrl = new URL(req.url);
          const isHttps = targetUrl.protocol === 'https:';
          const lib = isHttps ? https : httpModule;

          // 通过CONNECT隧道走代理
          const connectReq = (isHttpsProxy ? https : httpModule).request({
            host: proxyHost,
            port: proxyPort,
            method: 'CONNECT',
            path: `${targetUrl.hostname}:${targetUrl.port || (isHttps ? 443 : 80)}`,
          });

          connectReq.on('connect', (_res: any, socket: any) => {
            const headers: Record<string, string> = {};
            if (req.headers) {
              for (const [k, v] of Object.entries(req.headers)) {
                if (v !== undefined) headers[k] = Array.isArray(v) ? v[0] : v;
              }
            }

            const options = {
              hostname: targetUrl.hostname,
              port: targetUrl.port || (isHttps ? 443 : 80),
              path: targetUrl.pathname + targetUrl.search,
              method: req.method || 'GET',
              headers,
              agent: isHttps
                ? new https.Agent({ socket, rejectUnauthorized: false })
                : undefined,
              ...(isHttps ? {} : { socket }),
            };

            const proxyReq = (isHttps ? https : httpModule).request(options, (proxyRes: any) => {
              const responseHeaders: Record<string, string> = {};
              for (const [k, v] of Object.entries(proxyRes.headers)) {
                if (v !== undefined) responseHeaders[k] = Array.isArray(v) ? v[0] : v as string;
              }
              resolve({
                url: req.url,
                statusCode: proxyRes.statusCode || 0,
                statusMessage: proxyRes.statusMessage || '',
                headers: responseHeaders,
                body: proxyRes,
              });
            });

            proxyReq.on('error', reject);

            if (req.body) {
              if (typeof req.body === 'string') {
                proxyReq.end(req.body);
              } else if (Buffer.isBuffer(req.body)) {
                proxyReq.end(req.body);
              } else if (typeof (req.body as any).on === 'function') {
                // Node.js Stream
                const stream = req.body as any;
                const chunks: Buffer[] = [];
                stream.on('data', (chunk: Buffer) => chunks.push(chunk));
                stream.on('end', () => proxyReq.end(Buffer.concat(chunks)));
                stream.on('error', reject);
              } else {
                // AsyncIterableIterator - 收集所有数据后发送
                const collectAsync = async () => {
                  const chunks: Buffer[] = [];
                  for await (const chunk of req.body as AsyncIterable<Uint8Array>) {
                    chunks.push(Buffer.from(chunk));
                  }
                  return Buffer.concat(chunks);
                };
                collectAsync().then(buf => proxyReq.end(buf)).catch(reject);
              }
            } else {
              proxyReq.end();
            }
          });

          connectReq.on('error', reject);
          connectReq.end();
        });
      },
    };
  }

  async cloneRepository(options: GitCloneOptions): Promise<void> {
    const { url, dir, branch, depth = 1, token, timeout = this.DEFAULT_TIMEOUT, useMirror } = options;

    this.logger.log(`开始克隆仓库: ${url} -> ${dir} (超时: ${timeout}ms)`);

    // 确保目录存在
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 如果没有指定分支，尝试检测默认分支
    let targetBranch = branch;
    if (!targetBranch) {
      try {
        targetBranch = await this.detectDefaultBranch(url, token);
      } catch (e) {
        this.logger.warn(`检测默认分支失败，将使用回退策略: ${(e as Error).message}`);
        targetBranch = 'main';
      }
    }

    const authHeaders: any = {};
    if (token) {
      authHeaders['Authorization'] = `Bearer ${token}`;
    }

    // 构建URL列表：原始URL + 镜像URL（仅GitHub仓库）
    const urlsToTry: string[] = [url];
    if (useMirror !== false && url.includes('github.com')) {
      for (const mirror of this.GITHUB_MIRRORS) {
        let mirrorUrl: string;
        if (mirror.format === 'replace') {
          // 替换 https://github.com 为 https://gitclone.com/github.com
          mirrorUrl = url.replace('https://github.com', mirror.prefix + 'github.com');
        } else {
          // 前缀 + 完整URL：ghproxy.com/https://github.com/...
          mirrorUrl = mirror.prefix + url;
        }
        urlsToTry.push(mirrorUrl);
      }
    }

    // 尝试的分支名称列表
    const branchesToTry = [targetBranch, 'main', 'master', 'develop'].filter(
      (v, i, a) => a.indexOf(v) === i, // 去重
    );

    let lastError: Error | null = null;

    for (const currentUrl of urlsToTry) {
      for (const currentBranch of branchesToTry) {
        try {
          this.logger.log(`尝试克隆: ${currentUrl} (分支: ${currentBranch})`);

          // 创建可取消的超时 Promise
          let timeoutId: ReturnType<typeof setTimeout>;
          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => {
              this.logger.warn(`仓库克隆超时 (${timeout}ms)，中止操作: ${currentUrl}`);
              reject(new Error(`仓库克隆超时 (${timeout / 1000}秒)，请检查网络连接或稍后重试`));
            }, timeout);
          });

          // 创建克隆 Promise（使用代理）
          const clonePromise = git.clone({
            fs,
            http: this.createHttpWithProxy(),
            dir,
            url: currentUrl,
            ref: currentBranch,
            depth,
            singleBranch: true,
            headers: authHeaders,
            onAuth: () => ({ username: token || 'oauth2', password: '' }),
          });

          // 使用 Promise.race 实现超时控制
          await Promise.race([clonePromise, timeoutPromise]);
          clearTimeout(timeoutId!);
          this.logger.log(`仓库克隆完成: ${currentUrl} (分支: ${currentBranch})`);
          return;
        } catch (error) {
          lastError = error as Error;
          this.logger.warn(`克隆 ${currentUrl} (分支: ${currentBranch}) 失败: ${(error as Error).message}`);

          // 如果是认证错误，直接抛出不重试
          if ((error as Error).message && ((error as Error).message.includes('401') || (error as Error).message.includes('403'))) {
            throw error;
          }

          // 清理失败的目录，准备尝试下一个
          try {
            if (fs.existsSync(dir)) {
              fs.rmSync(dir, { recursive: true, force: true });
            }
          } catch {}

          // 如果是超时错误，继续尝试镜像源
          if ((error as Error).message?.includes('超时')) {
            this.logger.log(`直连超时，尝试下一个URL...`);
            break; // 跳过其他分支，尝试下一个URL
          }

          // 如果是 "Could not find" 错误（分支不存在），继续尝试下一个分支
          if ((error as Error).message?.includes('Could not find')) {
            continue;
          }

          // 其他错误也跳到下一个URL
          break;
        }
      }
    }

    // 所有尝试都失败
    throw lastError || new Error('无法克隆仓库，请检查仓库URL和访问权限。建议：1. 配置网络代理(HTTPS_PROXY) 2. 检查GitHub访问权限 3. 增加超时时间');
  }

  async listFiles(dir: string, ref = 'HEAD'): Promise<GitFile[]> {
    try {
      const files: GitFile[] = [];
      
      // 先解析ref为实际的commit SHA，避免每次循环都解析
      const commitOid = await git.resolveRef({ fs, dir, ref });
      
      const walk = async (path = '') => {
        let entries;
        try {
          const tree = await git.readTree({ fs, dir, oid: commitOid, filepath: path || undefined });
          entries = tree.tree.map(e => e.path);
        } catch {
          return;
        }
        
        for (const entry of entries) {
          const fullPath = path ? `${path}/${entry}` : entry;
          
          try {
            const tree = await git.readTree({ fs, dir, oid: commitOid, filepath: fullPath });
            // It's a directory
            files.push({
              path: fullPath,
              content: '',
              type: 'tree',
            });
            await walk(fullPath);
          } catch {
            // It's a file
            try {
              const { blob } = await git.readBlob({
                fs,
                dir,
                oid: commitOid,
                filepath: fullPath,
              });
              
              files.push({
                path: fullPath,
                content: Buffer.from(blob).toString('utf8'),
                type: 'blob',
              });
            } catch (err) {
              // Skip files that can't be read (binary, etc.)
            }
          }
        }
      };

      await walk();
      this.logger.log(`listFiles: 共 ${files.length} 个条目, 其中 blob ${files.filter(f => f.type === 'blob').length} 个`);
      return files;
    } catch (error) {
      this.logger.error(`列出文件失败: ${error.message}`);
      throw error;
    }
  }

  async readFile(dir: string, path: string, ref = 'HEAD'): Promise<string> {
    try {
      // 先将 ref 解析为实际的 commit OID
      const oid = await git.resolveRef({ fs, dir, ref });
      
      const { blob } = await git.readBlob({
        fs,
        dir,
        oid,
        filepath: path,
      });

      return Buffer.from(blob).toString('utf8');
    } catch (error) {
      this.logger.error(`读取文件失败: ${path} - ${error.message}`);
      throw error;
    }
  }

  async getFileTree(dir: string, ref = 'HEAD'): Promise<any> {
    try {
      const result: any[] = [];
      const oid = await git.resolveRef({ fs, dir, ref });
      
      const walkTree = async (oid: string, path = '') => {
        const { tree } = await git.readTree({ fs, dir, oid });
        
        for (const entry of tree) {
          const fullPath = path ? `${path}/${entry.path}` : entry.path;
          
          result.push({
            path: fullPath,
            type: entry.type === 'tree' ? 'tree' : 'blob',
            mode: entry.mode,
            oid: entry.oid,
          });
          
          if (entry.type === 'tree') {
            await walkTree(entry.oid, fullPath);
          }
        }
      };
      
      await walkTree(oid);
      return result;
    } catch (error) {
      this.logger.error(`获取文件树失败: ${error.message}`);
      throw error;
    }
  }

  async getCommitHistory(dir: string, depth = 10): Promise<any[]> {
    try {
      const commits = await git.log({
        fs,
        dir,
        depth,
      });

      return commits.map(commit => ({
        oid: commit.oid,
        message: commit.commit.message,
        author: commit.commit.author,
        committer: commit.commit.committer,
        parent: commit.commit.parent,
      }));
    } catch (error) {
      this.logger.error(`获取提交历史失败: ${error.message}`);
      throw error;
    }
  }

  async getDiff(dir: string, oldRef: string, newRef: string): Promise<string> {
    try {
      const changes: string[] = [];
      
      const getTreeEntries = async (ref: string) => {
        const oid = await git.resolveRef({ fs, dir, ref });
        const entries = new Map<string, any>();
        
        const walk = async (oid: string, path = '') => {
          const { tree } = await git.readTree({ fs, dir, oid });
          
          for (const entry of tree) {
            const fullPath = path ? `${path}/${entry.path}` : entry.path;
            entries.set(fullPath, entry);
            
            if (entry.type === 'tree') {
              await walk(entry.oid, fullPath);
            }
          }
        };
        
        await walk(oid);
        return entries;
      };
      
      const oldEntries = await getTreeEntries(oldRef);
      const newEntries = await getTreeEntries(newRef);
      
      // Find added files
      for (const [path] of newEntries) {
        if (!oldEntries.has(path)) {
          changes.push(`+ ${path}`);
        }
      }
      
      // Find deleted files
      for (const [path] of oldEntries) {
        if (!newEntries.has(path)) {
          changes.push(`- ${path}`);
        }
      }
      
      // Find modified files
      for (const [path, newEntry] of newEntries) {
        const oldEntry = oldEntries.get(path);
        if (oldEntry && oldEntry.oid !== newEntry.oid) {
          changes.push(`M ${path}`);
        }
      }

      return changes.join('\n');
    } catch (error) {
      this.logger.error(`获取差异失败: ${error.message}`);
      throw error;
    }
  }

  async getRepositoryInfo(dir: string): Promise<any> {
    try {
      const [currentBranch, branches, remotes] = await Promise.all([
        git.currentBranch({ fs, dir }),
        git.listBranches({ fs, dir }),
        git.listRemotes({ fs, dir }),
      ]);

      return {
        currentBranch,
        branches,
        remotes,
      };
    } catch (error) {
      this.logger.error(`获取仓库信息失败: ${error.message}`);
      throw error;
    }
  }

  async checkout(dir: string, ref: string): Promise<void> {
    try {
      await git.checkout({ fs, dir, ref });
      this.logger.log(`切换到分支: ${ref}`);
    } catch (error) {
      this.logger.error(`切换分支失败: ${error.message}`);
      throw error;
    }
  }

  async detectDefaultBranch(url: string, token?: string): Promise<string> {
    try {
      // 从URL提取owner/repo信息
      const urlMatch = url.match(/github\.com\/([^\/]+)\/([^\/]+)/i);
      if (!urlMatch) {
        this.logger.log(`无法从URL提取GitHub仓库信息，使用默认分支: ${url}`);
        return 'main';
      }

      const [, owner, repo] = urlMatch;
      const repoName = repo.replace('.git', '');
      
      const headers: any = {
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'AI-Code-Analysis-Platform',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await axios.get(
        `https://api.github.com/repos/${owner}/${repoName}`,
        { headers, timeout: 10000 }
      );

      if (response.data && response.data.default_branch) {
        this.logger.log(`检测到仓库默认分支: ${response.data.default_branch}`);
        return response.data.default_branch;
      }
    } catch (error) {
      this.logger.warn(`检测仓库默认分支失败: ${error.message}`);
    }

    this.logger.log('使用默认分支: main');
    return 'main';
  }

  async pull(dir: string, remote = 'origin', branch?: string): Promise<void> {
    try {
      await git.pull({
        fs,
        http: this.createHttpWithProxy(),
        dir,
        remote,
        ref: branch,
        onAuth: () => ({ username: 'oauth2', password: '' }),
      });
      this.logger.log(`拉取更新完成`);
    } catch (error) {
      this.logger.error(`拉取更新失败: ${error.message}`);
      throw error;
    }
  }
}