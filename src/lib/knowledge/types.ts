export interface KnowledgeQuery {
  query: string;
  domain?: string;
  limit?: number;
  filters?: Record<string, unknown>;
}

export interface KnowledgeResult {
  id: string;
  title: string;
  content: string;
  summary?: string;
  url?: string;
  category?: string;
  tags?: string[];
  source?: string;
  score?: number;
  metadata?: Record<string, unknown>;
}

export interface KnowledgeDocument {
  id: string | number;
  title: string;
  content: string;
  summary?: string;
  url?: string;
  category?: string;
  tags?: string[];
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface KnowledgeStrategy {
  query(params: KnowledgeQuery): Promise<KnowledgeResult[]>;
  add(document: KnowledgeDocument): Promise<void>;
  addBatch(documents: KnowledgeDocument[]): Promise<void>;
  delete(id: string): Promise<void>;
  update(id: string, document: Partial<KnowledgeDocument>): Promise<void>;
  getName(): string;
  healthCheck(): Promise<boolean>;
}

export interface PushResult {
  success: boolean;
  supabase?: boolean;
  chroma?: boolean;
  errors: string[];
}

export interface EmbeddingResult {
  vector: number[];
  model?: string;
}
