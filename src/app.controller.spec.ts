import { Test, TestingModule } from '@nestjs/testing';
import { AIAnalysisController } from './controllers/ai-analysis.controller';
import { AIEngineService } from './services/ai-engine.service';

describe('AIAnalysisController', () => {
  let controller: AIAnalysisController;
  let service: AIEngineService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AIAnalysisController],
      providers: [
        {
          provide: AIEngineService,
          useValue: {
            processRequest: jest.fn(),
            getAvailableEngines: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AIAnalysisController>(AIAnalysisController);
    service = module.get<AIEngineService>(AIEngineService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getAvailableEngines', () => {
    it('should return available engines', () => {
      const engines = ['claude', 'kimi', 'gemini', 'mimo'];
      jest.spyOn(service, 'getAvailableEngines').mockReturnValue(engines);

      expect(controller.getAvailableEngines()).toEqual(engines);
    });
  });

  describe('analyzeCode', () => {
    it('should analyze code', async () => {
      const request = {
        prompt: '测试代码分析',
        engine: 'mimo',
      };

      const response = {
        content: '分析结果',
        engine: 'mimo',
        tokenUsage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
        processingTime: 100,
      };

      jest.spyOn(service, 'processRequest').mockResolvedValue(response);

      const result = await controller.analyzeCode(request);
      expect(result).toEqual(response);
    });
  });
});