import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DEVICES_FILE = path.join(DATA_DIR, 'devices.json');

interface DeviceInterface {
  id: string;
  name: string;
  type: string;
  direction: 'input' | 'output';
  status: 'available' | 'in_use' | 'faulty';
  description?: string;
}

interface Device {
  id: number;
  name: string;
  type: string;
  description: string;
  specifications: string;
  quantity: number;
  status: string;
  nature: 'fixed' | 'temporary';
  inputInterfaces: DeviceInterface[];
  outputInterfaces: DeviceInterface[];
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
  lastCheckDate?: string;
  nextCheckDate?: string;
  usageCount?: number;
  faultHistory?: any[];
  softwareList?: any[];
  created_at: string;
  updated_at: string;
  source?: 'local' | 'feishu' | 'network';
}

async function getLocalDevices(): Promise<Device[]> {
  try {
    await fs.access(DATA_DIR);
  } catch {
    return [];
  }
  try {
    const data = await fs.readFile(DEVICES_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return parsed.map((d: any) => ({
      ...d,
      nature: d.nature || 'temporary',
      inputInterfaces: d.inputInterfaces || [],
      outputInterfaces: d.outputInterfaces || [],
      riskLevel: d.riskLevel || 'low',
      lastCheckDate: d.lastCheckDate || null,
      nextCheckDate: d.nextCheckDate || null,
      usageCount: d.usageCount || 0,
      faultHistory: d.faultHistory || [],
      softwareList: d.softwareList || [],
      source: 'local' as const,
    }));
  } catch {
    return [];
  }
}

async function getFeishuDevices(filter?: string): Promise<Device[]> {
  try {
    const baseUrl = process.env.UNIFIED_AGENT_URL || 'http://localhost:3002';
    const response = await fetch(`${baseUrl}/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: filter 
          ? `请查询飞书设备库中包含"${filter}"的设备，返回JSON格式的设备列表，包含name、type、location、status字段`
          : '请查询飞书设备库中的所有设备，返回JSON格式的设备列表，包含name、type、location、status字段',
        stream: false,
      }),
    });
    
    if (!response.ok) {
      console.error('[Device Priority] 飞书API响应失败:', response.status);
      return [];
    }
    
    const data = await response.json();
    const answer = data.answer || '';
    
    const jsonMatch = answer.match(/\[[\s\S]*\]|\{[\s\S]*"devices"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        const feishuDevices = Array.isArray(parsed) ? parsed : parsed.devices || [];
        return feishuDevices.map((d: any, idx: number) => ({
          id: 100000 + idx,
          name: d.name || `飞书设备${idx + 1}`,
          type: d.type || '未知',
          description: d.description || '',
          specifications: '',
          quantity: 1,
          status: d.status || '可用',
          nature: 'fixed' as const,
          inputInterfaces: [],
          outputInterfaces: [],
          riskLevel: 'low' as const,
          lastCheckDate: null,
          nextCheckDate: null,
          usageCount: 0,
          faultHistory: [],
          softwareList: [],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          source: 'feishu' as const,
        }));
      } catch (e) {
        console.error('[Device Priority] 解析飞书数据失败:', e);
      }
    }
    return [];
  } catch (error) {
    console.error('[Device Priority] 获取飞书设备失败:', error);
    return [];
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const keyword = searchParams.get('keyword');
    const priority = searchParams.get('priority') || 'local,feishu,network';
    
    const priorities = priority.split(',').map(p => p.trim());
    const allDevices: Device[] = [];
    const sourceMap: Record<string, string> = {
      'local': '本地数据库',
      'feishu': '飞书多维表格',
      'network': '网络搜索',
    };
    const sourceStats: Record<string, number> = {};
    priorities.forEach(p => sourceStats[p] = 0);

    for (const src of priorities) {
      if (src === 'local') {
        console.log('[Device Priority] 查询优先级: 本地数据库');
        let localDevices = await getLocalDevices();
        
        if (keyword) {
          const kw = keyword.toLowerCase();
          localDevices = localDevices.filter(d => 
            d.name.toLowerCase().includes(kw) ||
            d.type.toLowerCase().includes(kw) ||
            d.description.toLowerCase().includes(kw)
          );
        }
        
        allDevices.push(...localDevices);
        sourceStats['local'] = localDevices.length;
        
        if (localDevices.length > 0) {
          console.log(`[Device Priority] 本地数据库找到 ${localDevices.length} 台设备`);
        }
      } else if (src === 'feishu') {
        if (keyword) {
          console.log('[Device Priority] 查询优先级: 飞书多维表格');
          const feishuDevices = await getFeishuDevices(keyword);
          allDevices.push(...feishuDevices);
          sourceStats['feishu'] = feishuDevices.length;
          
          if (feishuDevices.length > 0) {
            console.log(`[Device Priority] 飞书找到 ${feishuDevices.length} 台设备`);
          }
        }
      } else if (src === 'network') {
        if (keyword && allDevices.length === 0) {
          console.log('[Device Priority] 查询优先级: 网络搜索');
        }
      }
    }

    const merged = {
      devices: allDevices,
      stats: {
        total: allDevices.length,
        bySource: {
          [sourceMap['local']]: sourceStats['local'],
          [sourceMap['feishu']]: sourceStats['feishu'],
        },
      },
      priority: priorities.map(p => sourceMap[p] || p),
    };

    return NextResponse.json({ 
      success: true, 
      data: merged.devices,
      stats: merged.stats,
      priority: merged.priority,
    });
  } catch (error) {
    console.error('[Device Priority] 错误:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get devices with priority' },
      { status: 500 }
    );
  }
}
