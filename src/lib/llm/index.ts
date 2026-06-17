// LLM Adapter 统一导出
export * from './types';
export * from './llm-adapter';
export * from './hermes-strategy';
export * from './deepseek-strategy';

// 便捷导出
export { LLMAdapter, getLLMAdapter } from './llm-adapter';
export { HermesStrategy } from './hermes-strategy';
export { DeepSeekStrategy } from './deepseek-strategy';
export type {
  LLMMessage,
  LLMConfig,
  LLMResponse,
  LLMStreamChunk,
  LLMStrategy,
} from './types';
