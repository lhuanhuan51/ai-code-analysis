import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check', () => {
    it('/health (GET)', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect('healthy');
    });
  });

  describe('AI Analysis', () => {
    it('/api/ai-analysis/engines (GET)', () => {
      return request(app.getHttpServer())
        .get('/api/ai-analysis/engines')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBeTruthy();
        });
    });

    it('/api/ai-analysis/analyze (POST)', () => {
      return request(app.getHttpServer())
        .post('/api/ai-analysis/analyze')
        .send({
          prompt: '测试分析',
          engine: 'mimo',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('content');
          expect(res.body).toHaveProperty('engine');
        });
    });
  });

  describe('Config', () => {
    it('/api/config/projects (GET)', () => {
      return request(app.getHttpServer())
        .get('/api/config/projects')
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBeTruthy();
        });
    });
  });

  describe('MCP Protocol', () => {
    it('/api/mcp/jsonrpc (POST) - initialize', () => {
      return request(app.getHttpServer())
        .post('/api/mcp/jsonrpc')
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {},
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.jsonrpc).toBe('2.0');
          expect(res.body.result).toHaveProperty('protocolVersion');
        });
    });

    it('/api/mcp/jsonrpc (POST) - tools/list', () => {
      return request(app.getHttpServer())
        .post('/api/mcp/jsonrpc')
        .send({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/list',
          params: {},
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.result).toHaveProperty('tools');
          expect(Array.isArray(res.body.result.tools)).toBeTruthy();
        });
    });
  });
});