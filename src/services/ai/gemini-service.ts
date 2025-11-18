import axios from 'axios';
import { AIMessage, AIResponse } from './types';

export class GeminiService {
  private apiKey: string;
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async generateCompletion(
    messages: AIMessage[],
    model: string = 'gemini-pro'
  ): Promise<AIResponse> {
    try {
      // Convert messages to Gemini format
      const contents = messages
        .filter(m => m.role !== 'system')
        .map(msg => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        }));

      // Add system message as first user message if present
      const systemMessage = messages.find(m => m.role === 'system');
      if (systemMessage) {
        contents.unshift({
          role: 'user',
          parts: [{ text: `System: ${systemMessage.content}` }],
        });
      }

      const response = await axios.post(
        `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`,
        {
          contents,
          generationConfig: {
            maxOutputTokens: 4096,
            temperature: 0.7,
          },
        }
      );

      const content = response.data.candidates?.[0]?.content?.parts?.[0]?.text || '';

      return {
        content,
        usage: {
          promptTokens: response.data.usageMetadata?.promptTokenCount || 0,
          completionTokens: response.data.usageMetadata?.candidatesTokenCount || 0,
          totalTokens: response.data.usageMetadata?.totalTokenCount || 0,
        },
      };
    } catch (error) {
      throw new Error(`Gemini error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
