// LLM Adapter 类型定义

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, any>;
      required?: string[];
    };
  };
}

export interface LLMConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stream?: boolean;
  customHeaders?: Record<string, string>;
  tools?: LLMTool[];
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  model?: string;
}

export interface LLMStreamChunk {
  content?: string;
  isComplete: boolean;
  error?: string;
}

// LLM Strategy 接口
export interface LLMStrategy {
  generate(messages: LLMMessage[], config?: LLMConfig): Promise<LLMResponse>;
  generateStream(messages: LLMMessage[], config?: LLMConfig): AsyncGenerator<LLMStreamChunk>;
  getName(): string;
}
