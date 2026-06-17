// LLM Adapter - 统一的LLM调用接口

import { LLMStrategy, LLMMessage, LLMConfig, LLMResponse, LLMStreamChunk } from './types';
import { HermesStrategy } from './hermes-strategy';
import { DeepSeekStrategy } from './deepseek-strategy';

export class LLMAdapter {
  private strategy: LLMStrategy;
  private availableStrategies: Map<string, () => LLMStrategy>;

  constructor() {
    this.availableStrategies = new Map();
    this.registerStrategy('hermes', () => new HermesStrategy());
    this.registerStrategy('deepseek', () => new DeepSeekStrategy());

    const defaultStrategy = process.env.DEFAULT_LLM_STRATEGY || 'deepseek';
    const factory = this.availableStrategies.get(defaultStrategy);
    if (!factory) {
      throw new Error(`Default strategy ${defaultStrategy} not found`);
    }
    this.strategy = factory();
  }

  /**
   * 注册新的策略
   */
  registerStrategy(name: string, factory: () => LLMStrategy) {
    this.availableStrategies.set(name, factory);
  }

  /**
   * 切换策略
   */
  switchStrategy(name: string): boolean {
    const factory = this.availableStrategies.get(name);
    if (!factory) {
      console.error(`Strategy ${name} not found`);
      return false;
    }

    try {
      this.strategy = factory();
      console.log(`Switched to strategy: ${name}`);
      return true;
    } catch (error) {
      console.error(`Failed to switch to strategy ${name}:`, error);
      return false;
    }
  }

  /**
   * 获取当前策略名称
   */
  getCurrentStrategy(): string {
    return this.strategy.getName();
  }

  /**
   * 获取所有可用策略
   */
  getAvailableStrategies(): string[] {
    return Array.from(this.availableStrategies.keys());
  }

  /**
   * 生成响应（非流式）
   */
  async generate(messages: LLMMessage[], config?: LLMConfig): Promise<LLMResponse> {
    return this.strategy.generate(messages, config);
  }

  /**
   * 生成响应（流式）
   */
  async *generateStream(messages: LLMMessage[], config?: LLMConfig): AsyncGenerator<LLMStreamChunk> {
    yield* this.strategy.generateStream(messages, config);
  }
}

// 单例实例
let llmAdapterInstance: LLMAdapter | null = null;

export function getLLMAdapter(): LLMAdapter {
  if (!llmAdapterInstance) {
    llmAdapterInstance = new LLMAdapter();
  }
  return llmAdapterInstance;
}
