import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // 启用全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // 配置Swagger文档
  const config = new DocumentBuilder()
    .setTitle('AI代码分析平台')
    .setDescription('AI代码分析平台API文档 - 支持GitLab仓库智能问答、多仓联合分析、项目记忆机制')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('ai-analysis', 'AI代码分析相关接口')
    .addTag('git-repos', 'Git仓库管理')
    .addTag('config', '配置管理')
    .addTag('auth', '权限认证')
    .addTag('feishu', '飞书机器人')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  // 启用CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  // 提供静态文件服务
  // 使用 process.cwd() 确保在生产环境中也能正确找到 public 文件夹
  const publicPath = join(process.cwd(), 'public');
  app.useStaticAssets(publicPath);

  // 不设置全局前缀，让控制器自己定义路径

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 AI代码分析平台已启动: http://localhost:${port}`);
  console.log(`📚 Swagger文档: http://localhost:${port}/api`);
  console.log(`🌐 前端页面: http://localhost:${port}/`);
}

bootstrap();