import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const AUDIT_LOGS_FILE = path.join(DATA_DIR, 'audit-logs.json');

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

// 读取审计日志
async function getAuditLogs(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(AUDIT_LOGS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// GET /api/audit-logs - 获取审计日志
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit');
    const entityType = searchParams.get('entity_type');
    const action = searchParams.get('action');

    let logs = await getAuditLogs();

    // 按实体类型过滤
    if (entityType) {
      logs = logs.filter((log: any) => log.entity_type === entityType);
    }

    // 按操作类型过滤
    if (action) {
      logs = logs.filter((log: any) => log.action === action);
    }

    // 限制数量
    if (limit) {
      logs = logs.slice(0, Number(limit));
    }

    return NextResponse.json({ success: true, data: logs });
  } catch (error) {
    console.error('Error getting audit logs:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get audit logs' },
      { status: 500 }
    );
  }
}
