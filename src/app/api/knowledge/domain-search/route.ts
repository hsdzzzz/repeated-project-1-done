import { NextRequest, NextResponse } from 'next/server';
import { getKnowledgeAdapter } from '@/lib/knowledge';

// 支持的领域列表
const SUPPORTED_DOMAINS = [
  '传播', '戏剧', '设备', '音视频', '灯光',
  '音响', '视频', '舞台', '演出', '技术', '运维', '安全', '其他'
] as const;

type Domain = typeof SUPPORTED_DOMAINS[number];

// POST - 按领域搜索知识（使用 Chroma）
export async function POST(request: NextRequest) {
  try {
    const adapter = getKnowledgeAdapter();
    const body = await request.json();
    
    const { query, domain, limit = 10 } = body;
    
    if (domain && !SUPPORTED_DOMAINS.includes(domain as any)) {
      return NextResponse.json({ 
        error: `不支持的领域。支持的领域: ${SUPPORTED_DOMAINS.join(', ')}` 
      }, { status: 400 });
    }
    
    const searchQuery = domain 
      ? `${query || ''} ${domain}`.trim()
      : (query || '');
    
    const results = await adapter.query({ query: searchQuery, limit });
    
    return NextResponse.json({
      success: true,
      domain: domain || 'all',
      query: query || '',
      count: results.length,
      results,
      supportedDomains: SUPPORTED_DOMAINS
    });
  } catch (error) {
    console.error('领域搜索失败:', error);
    return NextResponse.json({ 
      success: false,
      error: '领域搜索失败',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

// GET - 获取支持的领域列表
export async function GET() {
  return NextResponse.json({
    success: true,
    domains: SUPPORTED_DOMAINS
  });
}
