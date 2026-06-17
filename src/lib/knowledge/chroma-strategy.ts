import { KnowledgeStrategy, KnowledgeQuery, KnowledgeResult, KnowledgeDocument } from './types';

interface ChromaConfig {
  path?: string;
  collectionName?: string;
  embeddingFunction?: any;
}

const DEFAULT_COLLECTION = 'bailianfu_local_knowledge';

export class ChromaKnowledgeStrategy implements KnowledgeStrategy {
  private collectionName: string;
  private chromaClient: any;
  private collection: any;
  private initialized: boolean = false;

  constructor(config?: ChromaConfig) {
    this.collectionName = config?.collectionName || process.env.CHROMA_COLLECTION || DEFAULT_COLLECTION;
    this.chromaClient = null;
    this.collection = null;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;

    try {
      const { ChromaClient } = await import('chromadb');
      this.chromaClient = new ChromaClient({
        path: process.env.CHROMA_ENDPOINT || 'http://localhost:8000'
      });

      try {
        this.collection = await this.chromaClient.getOrCreateCollection({
          name: this.collectionName,
          metadata: { description: 'Knowledge base collection' }
        });
      } catch (e) {
        this.collection = this.chromaClient.getCollection(this.collectionName);
      }

      this.initialized = true;
    } catch (error) {
      console.error('Chroma initialization failed:', error);
      throw error;
    }
  }

  async query(params: KnowledgeQuery): Promise<KnowledgeResult[]> {
    try {
      await this.ensureInitialized();

      const results = await this.collection.query({
        queryTexts: [params.query],
        nResults: params.limit || 10,
        include: ['documents', 'metadatas', 'distances']
      });

      const documents = results.documents?.[0] || [];
      const metadatas = results.metadatas?.[0] || [];
      const distances = results.distances?.[0] || [];
      const ids = results.ids?.[0] || [];

      return documents.map((doc: string, index: number) => ({
        id: ids[index] || '',
        content: doc,
        title: metadatas[index]?.title || '',
        summary: metadatas[index]?.summary || doc.substring(0, 500),
        url: metadatas[index]?.url || '',
        category: metadatas[index]?.category || '',
        tags: metadatas[index]?.tags?.split(',') || [],
        source: metadatas[index]?.source || '',
        score: 1 - (distances[index] || 0),
        metadata: {
          created_at: metadatas[index]?.created_at,
          source_type: metadatas[index]?.source_type,
        },
      }));
    } catch (error) {
      console.error('Chroma query failed:', error);
      return [];
    }
  }

  async add(document: KnowledgeDocument): Promise<void> {
    try {
      await this.ensureInitialized();

      await this.collection.add({
        ids: [document.id],
        documents: [document.content],
        metadatas: [{
          title: document.title,
          summary: document.summary || document.content.substring(0, 500),
          url: document.url || '',
          category: document.category || '',
          tags: document.tags?.join(',') || '',
          source: document.source || 'api',
          created_at: new Date().toISOString(),
          source_type: 'knowledge',
        }]
      });
    } catch (error) {
      console.error('Chroma add failed:', error);
      throw error;
    }
  }

  async addBatch(documents: KnowledgeDocument[]): Promise<void> {
    try {
      await this.ensureInitialized();

      const ids = documents.map(d => d.id);
      const contents = documents.map(d => d.content);
      const metadatas = documents.map(d => ({
        title: d.title,
        summary: d.summary || d.content.substring(0, 500),
        url: d.url || '',
        category: d.category || '',
        tags: d.tags?.join(',') || '',
        source: d.source || 'api',
        created_at: new Date().toISOString(),
        source_type: 'knowledge',
      }));

      await this.collection.add({
        ids,
        documents: contents,
        metadatas
      });
    } catch (error) {
      console.error('Chroma batch add failed:', error);
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.ensureInitialized();
      await this.collection.delete({ ids: [id] });
    } catch (error) {
      console.error('Chroma delete failed:', error);
      throw error;
    }
  }

  async update(id: string, document: Partial<KnowledgeDocument>): Promise<void> {
    try {
      await this.delete(id);
      await this.add({
        id,
        title: document.title || '',
        content: document.content || '',
        summary: document.summary,
        url: document.url,
        category: document.category,
        tags: document.tags,
        source: document.source,
        metadata: document.metadata,
      });
    } catch (error) {
      console.error('Chroma update failed:', error);
      throw error;
    }
  }

  getName(): string {
    return 'chroma';
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.ensureInitialized();
      return this.collection !== null;
    } catch {
      return false;
    }
  }
}
