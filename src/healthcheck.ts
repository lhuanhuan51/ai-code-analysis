import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function healthcheck() {
  try {
    const app = await NestFactory.createApplicationContext(AppModule);
    
    // 检查数据库连接
    const sequelize = app.get('Sequelize');
    await sequelize.authenticate();
    
    console.log('Healthcheck passed');
    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('Healthcheck failed:', error.message);
    process.exit(1);
  }
}

healthcheck();