import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { exportLinkage, ExportedLinkage } from '@/lib/linkage-exporter';
import { ParsedLinkageNode, ParsedLinkageConnection } from '@/lib/llm/linkage-parser-client';

const EXPORT_DIR = path.join(process.cwd(), 'data', 'linkage-exports');

// 确保导出目录存在
async function ensureExportDir() {
  try {
    await fs.access(EXPORT_DIR);
  } catch {
    await fs.mkdir(EXPORT_DIR, { recursive: true });
  }
}

/**
 * POST /api/linkage/export
 * 从节点+连接数据导出三种格式的链路图文件
 * 
 * 请求体:
 * {
 *   name: string;           // 链路名称
 *   nodes: ParsedLinkageNode[];
 *   connections: ParsedLinkageConnection[];
 *   saveFiles?: boolean;    // 是否保存文件到本地 (默认 true)
 * }
 * 
 * 返回: ExportedLinkage + 各文件路径
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, nodes, connections, saveFiles = true } = body;

    if (!nodes || !Array.isArray(nodes) || nodes.length === 0) {
      return NextResponse.json(
        { success: false, error: 'nodes 不能为空' },
        { status: 400 }
      );
    }

    const linkageName = name || `链路图_${Date.now()}`;
    const result = exportLinkage(
      nodes as ParsedLinkageNode[],
      (connections || []) as ParsedLinkageConnection[],
      linkageName
    );

    let files: Record<string, string> = {};

    // 保存文件
    if (saveFiles) {
      await ensureExportDir();
      const timestamp = Date.now();
      const safeName = linkageName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_');

      const mermaidPath = path.join(EXPORT_DIR, `${safeName}_${timestamp}.mermaid`);
      const plantumlPath = path.join(EXPORT_DIR, `${safeName}_${timestamp}.puml`);

      await Promise.all([
        fs.writeFile(mermaidPath, result.mermaid, 'utf-8'),
        fs.writeFile(plantumlPath, result.plantuml, 'utf-8'),
      ]);

      files = {
        mermaid: mermaidPath,
        plantuml: plantumlPath,
      };

      console.log(`[linkage-export] 已保存: ${mermaidPath}`);
      console.log(`[linkage-export] 已保存: ${plantumlPath}`);
    }

    return NextResponse.json({
      success: true,
      data: {
        mermaid: result.mermaid,
        plantuml: result.plantuml,
        files,
      },
    });

  } catch (error) {
    console.error('[linkage-export] 导出失败:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '导出失败' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/linkage/export
 * 列出所有已导出的链路图文件
 */
export async function GET(request: NextRequest) {
  try {
    await ensureExportDir();
    const files = await fs.readdir(EXPORT_DIR);
    
    const diagrams = await Promise.all(
      files
        .filter(f => f.endsWith('.mermaid') || f.endsWith('.puml'))
        .map(async f => {
          const ext = f.split('.').pop()!;
          const stats = await fs.stat(path.join(EXPORT_DIR, f));
          return {
            name: f,
            path: path.join(EXPORT_DIR, f),
            format: ext === 'mermaid' ? 'mermaid' : 'plantuml',
            size: stats.size,
            createdAt: stats.birthtime.toISOString(),
          };
        })
    );

    diagrams.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({ success: true, data: diagrams });
  } catch (error) {
    return NextResponse.json({ success: false, data: [] });
  }
}
