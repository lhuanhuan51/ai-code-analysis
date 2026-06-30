import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import {
  User,
  Project,
  ChatSession,
  ChatMessage,
  ProjectMemory,
  ApprovalRequest,
  FeishuBot,
} from '../models';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        const dialect = configService.get('database.dialect') || 'mysql';
        const commonConfig = {
          dialect,
          models: [
            User,
            Project,
            ChatSession,
            ChatMessage,
            ProjectMemory,
            ApprovalRequest,
            FeishuBot,
          ],
          autoLoadModels: true,
          synchronize: true,
          logging: configService.get('database.logging'),
        };

        if (dialect === 'sqlite') {
          return {
            ...commonConfig,
            storage: configService.get('database.storage') || 'database.sqlite',
          };
        }

        return {
          ...commonConfig,
          host: configService.get('database.host'),
          port: configService.get('database.port'),
          username: configService.get('database.username'),
          password: configService.get('database.password'),
          database: configService.get('database.database'),
        };
      },
      inject: [ConfigService],
    }),
    SequelizeModule.forFeature([
      User,
      Project,
      ChatSession,
      ChatMessage,
      ProjectMemory,
      ApprovalRequest,
      FeishuBot,
    ]),
  ],
  exports: [SequelizeModule],
})
export class DatabaseModule {}