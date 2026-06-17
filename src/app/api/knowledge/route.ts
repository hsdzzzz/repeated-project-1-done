import { NextRequest, NextResponse } from 'next/server';
import { queryKnowledge } from '@/lib/feishu-knowledge';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    const domain = searchParams.get('domain') || undefined;
    const status = searchParams.get('status') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50');
    
    const knowledge = await queryKnowledge({ domain, status }, limit);
    
    return NextResponse.json({ 
      success: true,
      data: knowledge,
      total: knowledge.length 
    });
  } catch (error) {
    console.error('获取知识列表失败:', error);
    return NextResponse.json({ error: '获取知识列表失败' }, { status: 500 });
  }
}
