import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { JwtModule } from '@nestjs/jwt';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { AppController } from './controllers/app.controller';
import { AIAnalysisController } from './controllers/ai-analysis.controller';
import { GitReposController } from './controllers/git-repos.controller';
import { ConfigController } from './controllers/config.controller';
import { AuthController } from './controllers/auth.controller';
import { FeishuController } from './controllers/feishu.controller';
import { McpController } from './controllers/mcp.controller';
import { ChatController } from './controllers/chat.controller';
import { AIEngineService } from './services/ai-engine.service';
import { GitService } from './services/git.service';
import { SandboxService } from './services/sandbox.service';
import { ProjectMemoryService } from './services/project-memory.service';
import { AppConfigService } from './services/config.service';
import { AuthService } from './services/auth.service';
import { FeishuBotService } from './services/feishu-bot.service';
import { ImageAnalysisService } from './services/image-analysis.service';
import { ChatService } from './services/chat.service';
import { AuthGuard } from './guards/auth.guard';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    JwtModule.registerAsync({
      useFactory: (configService) => ({
        secret: configService.get('app.security.jwtSecret'),
        signOptions: {
          expiresIn: configService.get('app.security.jwtExpiresIn'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [
    AppController,
    AIAnalysisController,
    GitReposController,
    ConfigController,
    AuthController,
    FeishuController,
    McpController,
    ChatController,
  ],
  providers: [
    AIEngineService,
    GitService,
    SandboxService,
    ProjectMemoryService,
    AppConfigService,
    AuthService,
    FeishuBotService,
    ImageAnalysisService,
    ChatService,
    AuthGuard,
  ],
  exports: [
    AIEngineService,
    GitService,
    SandboxService,
    ProjectMemoryService,
    AppConfigService,
    AuthService,
    FeishuBotService,
    ImageAnalysisService,
    ChatService,
  ],
})
export class AppModule {}