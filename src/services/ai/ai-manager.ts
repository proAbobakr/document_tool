import { LocalAIService } from './local-ai';
import { ClaudeAIService } from './claude-ai';
import { OpenAIService } from './openai-service';
import { GeminiService } from './gemini-service';
import { AIConfig, AIMessage, AIResponse, AIProvider } from './types';

export class AIManager {
  private config: AIConfig;
  private localService?: LocalAIService;
  private claudeService?: ClaudeAIService;
  private openaiService?: OpenAIService;
  private geminiService?: GeminiService;

  constructor(config: AIConfig) {
    this.config = config;
    this.initializeService();
  }

  private initializeService() {
    switch (this.config.provider) {
      case 'local':
        this.localService = new LocalAIService(this.config.localEndpoint);
        break;
      case 'claude':
        if (!this.config.apiKey) throw new Error('Claude API key required');
        this.claudeService = new ClaudeAIService(this.config.apiKey);
        break;
      case 'gpt':
        if (!this.config.apiKey) throw new Error('OpenAI API key required');
        this.openaiService = new OpenAIService(this.config.apiKey);
        break;
      case 'gemini':
        if (!this.config.apiKey) throw new Error('Gemini API key required');
        this.geminiService = new GeminiService(this.config.apiKey);
        break;
    }
  }

  async generateCompletion(messages: AIMessage[]): Promise<AIResponse> {
    const model = this.config.model;

    switch (this.config.provider) {
      case 'local':
        if (!this.localService) throw new Error('Local service not initialized');
        return this.localService.generateCompletion(messages, model);
      case 'claude':
        if (!this.claudeService) throw new Error('Claude service not initialized');
        return this.claudeService.generateCompletion(messages, model);
      case 'gpt':
        if (!this.openaiService) throw new Error('OpenAI service not initialized');
        return this.openaiService.generateCompletion(messages, model);
      case 'gemini':
        if (!this.geminiService) throw new Error('Gemini service not initialized');
        return this.geminiService.generateCompletion(messages, model);
      default:
        throw new Error(`Unknown provider: ${this.config.provider}`);
    }
  }

  async checkHealth(): Promise<boolean> {
    if (this.config.provider === 'local' && this.localService) {
      return this.localService.checkHealth();
    }
    return true;
  }

  updateConfig(config: Partial<AIConfig>) {
    this.config = { ...this.config, ...config };
    this.initializeService();
  }

  getConfig(): AIConfig {
    return { ...this.config };
  }
}
