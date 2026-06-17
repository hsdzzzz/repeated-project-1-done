import { ChromaKnowledgeStrategy } from './chroma-strategy';
import { ChromaKnowledgeStrategy as Chroma } from './chroma-strategy';

export interface KnowledgeDocument {
  id?: string;
  title: string;
  content: string;
  domain?: string;
  sourceType?: string;
  sourceName?: string;
  sourceUrl?: string;
  metadata?: Record<string, any>;
}

export interface SyncResult {
  success: boolean;
  synced: number;
  failed: number;
  errors: string[];
}

export async function syncKnowledgeToChroma(knowledge: KnowledgeDocument): Promise<boolean> {
  try {
    const chroma = new ChromaKnowledgeStrategy();
    
    await chroma.add({
      id: knowledge.id || `feishu_${Date.now()}`,
      title: knowledge.title,
      content: knowledge.content,
      category: knowledge.domain || '未分类',
      tags: [
        knowledge.sourceType || '',
        knowledge.sourceName || '',
        knowledge.domain || '',
      ].filter(Boolean),
      metadata: {
        source: 'feishu',
        sourceType: knowledge.sourceType,
        sourceName: knowledge.sourceName,
        sourceUrl: knowledge.sourceUrl,
        domain: knowledge.domain,
        syncedAt: new Date().toISOString(),
        ...knowledge.metadata,
      },
    });

    return true;
  } catch (error) {
    console.error('同步知识到Chroma失败:', error);
    return false;
  }
}

export async function syncBatchToChroma(items: KnowledgeDocument[]): Promise<SyncResult> {
  const result: SyncResult = {
    success: false,
    synced: 0,
    failed: 0,
    errors: [],
  };

  for (const item of items) {
    try {
      const success = await syncKnowledgeToChroma(item);
      if (success) {
        result.synced++;
      } else {
        result.failed++;
        result.errors.push(`同步失败: ${item.title}`);
      }
    } catch (error) {
      result.failed++;
      result.errors.push(`错误: ${item.title} - ${error instanceof Error ? error.message : 'Unknown'}`);
    }
  }

  result.success = result.failed === 0;
  return result;
}

export async function searchInChroma(query: string, limit: number = 10): Promise<any[]> {
  try {
    const chroma = new ChromaKnowledgeStrategy();
    const results = await chroma.query({ query, limit });
    return results;
  } catch (error) {
    console.error('Chroma搜索失败:', error);
    return [];
  }
}

export async function deleteFromChroma(id: string): Promise<boolean> {
  try {
    const chroma = new ChromaKnowledgeStrategy();
    await chroma.delete(id);
    return true;
  } catch (error) {
    console.error('从Chroma删除失败:', error);
    return false;
  }
}
