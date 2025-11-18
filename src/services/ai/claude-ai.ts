import Anthropic from '@anthropic-ai/sdk';
import { AIMessage, AIResponse } from './types';

export class ClaudeAIService {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async generateCompletion(
    messages: AIMessage[],
    model: string = 'claude-3-5-sonnet-20241022'
  ): Promise<AIResponse> {
    try {
      // Extract system message if present
      const systemMessage = messages.find(m => m.role === 'system');
      const userMessages = messages.filter(m => m.role !== 'system');

      const response = await this.client.messages.create({
        model,
        max_tokens: 4096,
        system: systemMessage?.content,
        messages: userMessages.map(msg => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        })),
      });

      const content = response.content[0].type === 'text'
        ? response.content[0].text
        : '';

      return {
        content,
        usage: {
          promptTokens: response.usage.input_tokens,
          completionTokens: response.usage.output_tokens,
          totalTokens: response.usage.input_tokens + response.usage.output_tokens,
        },
      };
    } catch (error) {
      throw new Error(`Claude AI error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
