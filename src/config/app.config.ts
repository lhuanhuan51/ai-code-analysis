import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  // 应用配置
  name: process.env.APP_NAME || 'AI代码分析平台',
  version: process.env.APP_VERSION || '1.0.0',
  port: parseInt(process.env.PORT, 10) || 3000,
  environment: process.env.NODE_ENV || 'development',

  // 部署模式
  deployMode: process.env.DEPLOY_MODE || 'STANDARD', // STANDARD | MCP_ONLY

  // 安全配置
  security: {
    jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
    apiTokenHeader: process.env.API_TOKEN_HEADER || 'X-API-Token',
    corsOrigin: process.env.CORS_ORIGIN || '*',
  },

  // 飞书配置
  feishu: {
    enabled: process.env.FEISHU_ENABLED === 'true' || false,
    appId: process.env.FEISHU_APP_ID || '',
    appSecret: process.env.FEISHU_APP_SECRET || '',
    verificationToken: process.env.FEISHU_VERIFICATION_TOKEN || '',
    encryptKey: process.env.FEISHU_ENCRYPT_KEY || '',
  },

  // GitLab配置
  gitlab: {
    baseUrl: process.env.GITLAB_BASE_URL || 'https://gitlab.com',
    apiVersion: process.env.GITLAB_API_VERSION || 'v4',
    privateToken: process.env.GITLAB_PRIVATE_TOKEN || '',
  },

  // 权限审批配置
  approval: {
    enabled: process.env.APPROVAL_ENABLED === 'true' || false,
    endpoint: process.env.APPROVAL_ENDPOINT || '',
    apiKey: process.env.APPROVAL_API_KEY || '',
  },

  // 日志配置
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/app.log',
    maxSize: process.env.LOG_MAX_SIZE || '10m',
    maxFiles: process.env.LOG_MAX_FILES || '14d',
  },
}));