import { LLMStrategy, LLMMessage, LLMConfig, LLMResponse, LLMStreamChunk } from './types';

export class DeepSeekStrategy implements LLMStrategy {
  private baseURL: string;
  private apiKey: string;
  private timeout: number;

  constructor() {
    this.baseURL = process.env.DEEPAGENT_BASE_URL || 'https://api.minimax.io';
    this.apiKey = process.env.DEEPAGENT_API_KEY || '';
    this.timeout = parseInt(process.env.DEEPAGENT_TIMEOUT || '60000');
  }

  async generate(messages: LLMMessage[], config?: LLMConfig): Promise<LLMResponse> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const body: any = {
        model: config?.model || process.env.DEEPAGENT_MODEL || 'MiniMax-Text-01',
        messages,
        temperature: config?.temperature,
        max_tokens: config?.maxTokens,
      };

      if (config?.tools && config.tools.length > 0) {
        body.tools = config.tools;
      }

      const response = await fetch(`${this.baseURL}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`DeepSeek API error: ${response.status} - ${error}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      return {
        content,
        usage: data.usage,
        model: data.model,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`DeepSeek request timeout after ${this.timeout}ms`);
      }
      throw error;
    }
  }

  async *generateStream(messages: LLMMessage[], config?: LLMConfig): AsyncGenerator<LLMStreamChunk> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const body: any = {
        model: config?.model || 'MiniMax-Text-01',
        messages,
        temperature: config?.temperature,
        max_tokens: config?.maxTokens,
        stream: true,
      };

      if (config?.tools && config.tools.length > 0) {
        body.tools = config.tools;
      }

      const response = await fetch(`${this.baseURL}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        yield {
          isComplete: true,
          error: `DeepSeek API error: ${response.status} - ${errorText}`,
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

            if (trimmed.startsWith('data: ')) {
              const dataStr = trimmed.slice(6);
              if (dataStr === '[DONE]') {
                yield { isComplete: true };
                return;
              }

              try {
                const json = JSON.parse(dataStr);
                const delta = json.choices?.[0]?.delta;

                if (delta?.content) {
                  yield { content: delta.content, isComplete: false };
                }

                if (delta?.tool_calls) {
                  for (const toolCall of delta.tool_calls) {
                    yield {
                      content: JSON.stringify(toolCall),
                      isComplete: false,
                    };
                  }
                }

                if (json.choices?.[0]?.finish_reason === 'stop') {
                  yield { isComplete: true };
                  return;
                }
              } catch {
              }
            } else if (trimmed === '[DONE]') {
              yield { isComplete: true };
              return;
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
          error: `DeepSeek request timeout after ${this.timeout}ms`,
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
    return 'deepseek';
  }
}
