import { LLMMessage, LLMConfig, LLMResponse, LLMStreamChunk, LLMStrategy } from './types';

export class HermesStrategy implements LLMStrategy {
  private baseURL: string;
  private timeout: number;

  constructor() {
    this.baseURL = process.env.HERMES_URL || 'http://localhost:11434';
    this.timeout = parseInt(process.env.HERMES_TIMEOUT || '120000');
  }

  async generate(messages: LLMMessage[], config?: LLMConfig): Promise<LLMResponse> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(`${this.baseURL}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config?.model || 'llama3.2',
          messages,
          stream: false,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Hermes API error: ${response.status} - ${error}`);
      }

      const data = await response.json();

      return {
        content: data.response || '',
        usage: data.context ? { promptTokens: data.context, completionTokens: data.eval_count } : undefined,
        model: data.model,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`Hermes request timeout after ${this.timeout}ms`);
      }
      throw error;
    }
  }

  async *generateStream(messages: LLMMessage[], config?: LLMConfig): AsyncGenerator<LLMStreamChunk> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(`${this.baseURL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config?.model || 'llama3.2',
          messages,
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        yield {
          isComplete: true,
          error: `Hermes API error: ${response.status} - ${errorText}`,
        };
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        yield { isComplete: true, error: 'No response body' };
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            try {
              const json = JSON.parse(trimmed);
              const content = json.message?.content || json.response || json.delta;
              if (content) {
                yield { content, isComplete: false };
              }
              if (json.done) {
                yield { isComplete: true };
                return;
              }
            } catch {
            }
          }
        }

        yield { isComplete: true };
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        yield {
          isComplete: true,
          error: `Hermes request timeout after ${this.timeout}ms`,
        };
      } else {
        yield {
          isComplete: true,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }
  }

  getName(): string {
    return 'hermes';
  }
}
