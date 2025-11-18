import axios from 'axios';
import { AIMessage, AIResponse } from './types';

export class LocalAIService {
  private endpoint: string;

  constructor(endpoint: string = 'http://localhost:11434') {
    this.endpoint = endpoint;
  }

  async generateCompletion(
    messages: AIMessage[],
    model: string = 'llama2'
  ): Promise<AIResponse> {
    try {
      const response = await axios.post(`${this.endpoint}/api/chat`, {
        model,
        messages: messages.map(msg => ({
          role: msg.role,
          content: msg.content,
        })),
        stream: false,
      });

      return {
        content: response.data.message.content,
      };
    } catch (error) {
      throw new Error(`Local AI error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const response = await axios.get(`${this.endpoint}/api/tags`);
      return response.data.models?.map((m: any) => m.name) || [];
    } catch (error) {
      console.error('Failed to list local models:', error);
      return [];
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await axios.get(`${this.endpoint}/api/tags`, { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }
}
