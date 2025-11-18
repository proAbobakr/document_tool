export type AIProvider = 'local' | 'claude' | 'gpt' | 'gemini';

export interface AIConfig {
  provider: AIProvider;
  apiKey?: string;
  model?: string;
  localEndpoint?: string; // For Ollama or other local models
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface DocumentationRequest {
  code: string;
  fileName: string;
  fileType: string;
  projectType: 'android' | 'ios' | 'spring' | 'general';
  context?: string;
}
