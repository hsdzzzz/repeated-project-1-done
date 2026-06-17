import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { queryKnowledge, createKnowledge } from '@/lib/feishu-knowledge';

const DATA_DIR = path.join(process.cwd(), 'data');
const KNOWLEDGE_FILE = path.join(DATA_DIR, 'knowledge.json');

interface LocalKnowledge {
  id?: number;
  title: string;
  content: string;
  domain: string;
  sourceType: string;
  sourceName: string;
  sourceUrl: string;
  status: string;
  createdAt: string;
}

async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function getLocalKnowledge(): Promise<LocalKnowledge[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(KNOWLEDGE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveLocalKnowledge(knowledge: LocalKnowledge[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(KNOWLEDGE_FILE, JSON.stringify(knowledge, null, 2), 'utf-8');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;

    if (!action || !['push', 'pull'].includes(action)) {
      return NextResponse.json(
        { success: false, error: '请指定 action: push(本地→飞书) 或 pull(飞书→本地)' },
        { status: 400 }
      );
    }

    if (action === 'push') {
      return await pushToFeishu();
    } else if (action === 'pull') {
      return await pullFromFeishu();
    }

  } catch (error) {
    console.error('知识库同步失败:', error);
    return NextResponse.json(
      { success: false, error: `同步失败: ${error instanceof Error ? error.message : 'Unknown'}` },
      { status: 500 }
    );
  }
}

async function pushToFeishu() {
  const localKnowledge = await getLocalKnowledge();

  if (localKnowledge.length === 0) {
    return NextResponse.json({
      success: true,
      action: 'push',
      message: '本地知识库为空，无需同步',
      pushed: 0,
      skipped: 0,
    });
  }

  let pushed = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const k of localKnowledge) {
    try {
      await createKnowledge({
        title: k.title,
        content: k.content,
        domain: k.domain || '未分类',
        sourceType: k.sourceType || '',
        sourceName: k.sourceName || '',
        sourceUrl: k.sourceUrl || '',
        status: k.status || '待审核',
      });
      pushed++;
    } catch (e: any) {
      skipped++;
      errors.push(`${k.title}: ${e.message}`);
    }
  }

  return NextResponse.json({
    success: true,
    action: 'push',
    message: `知识库同步完成: 推送${pushed}条，跳过${skipped}条`,
    pushed,
    skipped,
    errors: errors.length > 0 ? errors : undefined,
  });
}

async function pullFromFeishu() {
  const feishuKnowledge = await queryKnowledge({}, 200);

  if (feishuKnowledge.length === 0) {
    return NextResponse.json({
      success: true,
      action: 'pull',
      message: '飞书知识库为空',
      pulled: 0,
    });
  }

  const mappedKnowledge: LocalKnowledge[] = feishuKnowledge.map((fk, index) => ({
    id: Date.now() + index,
    title: fk.title,
    content: fk.content,
    domain: fk.domain || '未分类',
    sourceType: fk.sourceType || '',
    sourceName: fk.sourceName || '',
    sourceUrl: fk.sourceUrl || '',
    status: fk.status || '待审核',
    createdAt: fk.createdAt || new Date().toISOString(),
  }));

  await saveLocalKnowledge(mappedKnowledge);

  return NextResponse.json({
    success: true,
    action: 'pull',
    message: `已从飞书拉取${mappedKnowledge.length}条知识数据到本地`,
    pulled: mappedKnowledge.length,
  });
}
