import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const KNOWLEDGE_BASE_DIR = path.join(process.cwd(), 'graphify-corpus', 'feishu-knowledge');

interface LocalDoc {
  id: string;
  title: string;
  content: string;
  domain: string;
  sourceType: string;
  sourceName: string;
  sourceUrl: string;
  status: string;
  createdAt: string;
}

function extractDomainFromFilename(filename: string): string {
  // 从文件名推断领域
  if (filename.includes('SRT')) return '传输协议';
  if (filename.includes('NDI')) return '网络协议';
  if (filename.includes('FFmpeg')) return '开发框架';
  if (filename.includes('GStreamer')) return '开发框架';
  if (filename.includes('GYT') || filename.includes('广电')) return '行业标准';
  if (filename.includes('索尼') || filename.includes('FX3')) return '设备规格';
  return '未分类';
}

function extractTitleFromFilename(filename: string): string {
  // 去掉序号前缀，如 "01-xxx.md" -> "xxx.md"
  return filename.replace(/^\d+-/, '').replace(/\.md$/, '');
}

export async function GET() {
  try {
    const files = await fs.readdir(KNOWLEDGE_BASE_DIR);

    // 只处理 .md 文件，排除 graphify-out 目录
    const mdFiles = files.filter(f => f.endsWith('.md'));

    const documents: LocalDoc[] = await Promise.all(
      mdFiles.map(async (filename, index) => {
        const filePath = path.join(KNOWLEDGE_BASE_DIR, filename);
        const content = await fs.readFile(filePath, 'utf-8');

        // 提取标题（从文件内容的第一行 # 标题）
        let title = extractTitleFromFilename(filename);
        const firstLineMatch = content.match(/^#\s+(.+)$/m);
        if (firstLineMatch) {
          title = firstLineMatch[1].trim();
        }

        // 截取内容摘要（去掉标题行，最多2000字符）
        const contentWithoutTitle = content.replace(/^#.*$/m, '').trim();
        const summary = contentWithoutTitle.slice(0, 2000);

        return {
          id: `local-${index}`,
          title,
          content: summary,
          domain: extractDomainFromFilename(filename),
          sourceType: '本地文档',
          sourceName: filename,
          sourceUrl: '',
          status: '已同步',
          createdAt: new Date().toISOString(),
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: documents,
      total: documents.length,
    });
  } catch (error) {
    console.error('读取本地知识库失败:', error);
    return NextResponse.json(
      { success: false, error: '读取本地知识库失败' },
      { status: 500 }
    );
  }
}
