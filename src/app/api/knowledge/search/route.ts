import { NextRequest, NextResponse } from 'next/server';
import { getKnowledgeAdapter } from '@/lib/knowledge';

// POST - 搜索知识（使用 Chroma 向量搜索）
export async function POST(request: NextRequest) {
  try {
    const adapter = getKnowledgeAdapter();
    const body = await request.json();
    
    const { query, limit = 10 } = body;
    
    if (!query) {
      return NextResponse.json({ error: '搜索关键词不能为空' }, { status: 400 });
    }
    
    const results = await adapter.query({ query, limit });
    
    return NextResponse.json({
      knowledge: results,
      equipment: [],
    });
  } catch (error) {
    console.error('搜索失败:', error);
    return NextResponse.json({ error: '搜索失败' }, { status: 500 });
  }
}

// GET - 获取 Chroma 状态
export async function GET() {
  try {
    const adapter = getKnowledgeAdapter();
    const healthy = await adapter.healthCheck();
    
    return NextResponse.json({
      status: healthy ? 'connected' : 'disconnected',
      provider: 'chroma',
    });
  } catch (error) {
    return NextResponse.json({ 
      status: 'error',
      error: error instanceof Error ? error.message : '检查失败' 
    }, { status: 500 });
  }
}
