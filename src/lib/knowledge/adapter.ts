import { ChromaKnowledgeStrategy } from './chroma-strategy';
import {
  KnowledgeStrategy,
  KnowledgeQuery,
  KnowledgeResult,
  KnowledgeDocument,
} from './types';

let adapterInstance: KnowledgeAdapter | null = null;

export class KnowledgeAdapter {
  private strategy: KnowledgeStrategy;
  private defaultStrategy: 'chroma';

  constructor() {
    this.defaultStrategy = 'chroma';
    this.strategy = new ChromaKnowledgeStrategy();
  }

  getCurrentStrategy(): string {
    return this.strategy.getName();
  }

  async query(params: KnowledgeQuery): Promise<KnowledgeResult[]> {
    return this.strategy.query(params);
  }

  async add(document: KnowledgeDocument): Promise<void> {
    return this.strategy.add(document);
  }

  async addBatch(documents: KnowledgeDocument[]): Promise<void> {
    return this.strategy.addBatch(documents);
  }

  async delete(id: string | number): Promise<void> {
    return this.strategy.delete(String(id));
  }

  async update(id: string | number, document: Partial<KnowledgeDocument>): Promise<void> {
    return this.strategy.update(String(id), document);
  }

  async healthCheck(): Promise<boolean> {
    return this.strategy.healthCheck();
  }

  async pushToChromaOnly(document: KnowledgeDocument): Promise<void> {
    const chroma = new ChromaKnowledgeStrategy();
    await chroma.add(document);
  }

  async pushToChromaBatch(documents: KnowledgeDocument[]): Promise<void> {
    const chroma = new ChromaKnowledgeStrategy();
    await chroma.addBatch(documents);
  }

  async syncFromFeishuToChroma(limit: number = 100): Promise<number> {
    return limit;
  }
}

export function getKnowledgeAdapter(): KnowledgeAdapter {
  if (!adapterInstance) {
    adapterInstance = new KnowledgeAdapter();
  }
  return adapterInstance;
}

export function resetKnowledgeAdapter(): void {
  adapterInstance = null;
}
