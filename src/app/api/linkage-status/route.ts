import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const LINKAGE_STATUS_FILE = path.join(process.cwd(), 'data', 'linkage-status.json');

interface LinkageStatus {
  linkageId: number;
  status: 'up' | 'down' | 'degraded';
  uptime: number;
  latency: number;
  bandwidth: number;
  lastUpdate: string;
  connectionStatuses: Array<{
    connectionId: number;
    status: 'up' | 'down';
    sourceDeviceId: number;
    targetDeviceId: number;
    signalStrength: number;
  }>;
}

function readLinkageStatus(): LinkageStatus[] {
  try {
    if (!fs.existsSync(LINKAGE_STATUS_FILE)) {
      return [];
    }
    const data = fs.readFileSync(LINKAGE_STATUS_FILE, 'utf-8');
    return JSON.parse(data) as LinkageStatus[];
  } catch (error) {
    console.error('读取链路状态失败:', error);
    return [];
  }
}

// GET - 获取链路状态列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const linkageId = searchParams.get('linkageId');
    
    let linkageStatus = readLinkageStatus();
    
    if (linkageId) {
      linkageStatus = linkageStatus.filter(l => l.linkageId === parseInt(linkageId));
    }
    
    return NextResponse.json({ success: true, data: linkageStatus });
  } catch (error) {
    console.error('获取链路状态失败:', error);
    return NextResponse.json(
      { success: false, error: '获取链路状态失败' },
      { status: 500 }
    );
  }
}
