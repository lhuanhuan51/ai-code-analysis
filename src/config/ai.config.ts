import { registerAs } from '@nestjs/config';

export default registerAs('ai', () => ({
  // AI引擎配置
  engines: {
    claude: {
      enabled: process.env.CLAUDE_ENABLED === 'true',
      apiKey: process.env.CLAUDE_API_KEY || '',
      model: process.env.CLAUDE_MODEL || 'claude-3-sonnet-20240229',
      maxTokens: parseInt(process.env.CLAUDE_MAX_TOKENS, 10) || 4096,
      baseUrl: process.env.CLAUDE_BASE_URL || '',
    },
    kimi: {
      enabled: process.env.KIMI_ENABLED === 'true' || false,
      apiKey: process.env.KIMI_API_KEY || '',
      model: process.env.KIMI_MODEL || 'moonshot-v1-8k',
      maxTokens: parseInt(process.env.KIMI_MAX_TOKENS, 10) || 4096,
    },
    gemini: {
      enabled: process.env.GEMINI_ENABLED === 'true' || false,
      apiKey: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || 'gemini-pro',
      maxTokens: parseInt(process.env.GEMINI_MAX_TOKENS, 10) || 4096,
      visionEnabled: process.env.GEMINI_VISION_ENABLED === 'true' || true,
    },
    mimo: {
      enabled: process.env.MIMO_ENABLED === 'true',
      apiKey: process.env.MIMO_API_KEY || '',
      model: process.env.MIMO_MODEL || 'mimo-v2.5',
      maxTokens: parseInt(process.env.MIMO_MAX_TOKENS, 10) || 4096,
      baseUrl: process.env.MIMO_BASE_URL || 'https://token-plan-sgp.xiaomimimo.com/v1',
      protocol: process.env.MIMO_PROTOCOL || 'openai', // openai 或 anthropic
    },
  },

  // 默认AI引擎
  defaultEngine: process.env.DEFAULT_AI_ENGINE || 'mimo',

  // 流式响应配置
  streaming: {
    enabled: process.env.AI_STREAMING_ENABLED === 'true' || true,
    timeout: parseInt(process.env.AI_STREAMING_TIMEOUT, 10) || 30000,
  },

  // 项目记忆配置
  memory: {
    enabled: process.env.AI_MEMORY_ENABLED === 'true' || true,
    maxMemories: parseInt(process.env.AI_MAX_MEMORIES, 10) || 1000,
    summaryInterval: parseInt(process.env.AI_SUMMARY_INTERVAL, 10) || 24 * 60 * 60 * 1000, // 24小时
  },

  // 沙盒配置
  sandbox: {
    enabled: process.env.SANDBOX_ENABLED === 'true' || true,
    timeout: parseInt(process.env.SANDBOX_TIMEOUT, 10) || 60000,
    memoryLimit: process.env.SANDBOX_MEMORY_LIMIT || '512m',
    cpuLimit: parseInt(process.env.SANDBOX_CPU_LIMIT, 10) || 50,
  },
}));