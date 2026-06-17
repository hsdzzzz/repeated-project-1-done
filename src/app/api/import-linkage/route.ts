import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const TEMPLATES_FILE = path.join(DATA_DIR, 'linkage-templates.json');
const DEVICES_FILE = path.join(DATA_DIR, 'devices.json');
const LINKAGES_FILE = path.join(DATA_DIR, 'linkages.json');

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

// 读取链路模板
async function getTemplates(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(TEMPLATES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 读取设备列表
async function getDevices(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(DEVICES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 读取链路列表
async function getLinkages(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(LINKAGES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 保存链路列表
async function saveLinkages(linkages: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(LINKAGES_FILE, JSON.stringify(linkages, null, 2), 'utf-8');
}

// 保存设备列表
async function saveDevices(devices: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DEVICES_FILE, JSON.stringify(devices, null, 2), 'utf-8');
}

// POST /api/import-linkage - 导入链路模板
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { templateId, name, copyToDeviceLibrary = false } = body;

    if (!templateId) {
      return NextResponse.json(
        { success: false, error: 'Template ID is required' },
        { status: 400 }
      );
    }

    const templates = await getTemplates();
    const template = templates.find((t: any) => t.id === templateId);

    if (!template) {
      return NextResponse.json(
        { success: false, error: 'Template not found' },
        { status: 404 }
      );
    }

    const devices = await getDevices();
    const linkages = await getLinkages();
    const timestamp = Date.now();

    // 生成新的设备和链路数据
    const newDeviceIds = new Map<string, number>();
    const newDevices: any[] = [];

    // 创建设备
    template.devices.forEach((templateDevice: any) => {
      const newDeviceId = Date.now() + Math.random();
      newDeviceIds.set(templateDevice.id, newDeviceId);
      
      newDevices.push({
        id: newDeviceId,
        name: `${templateDevice.name} (副本 ${timestamp})`,
        type: templateDevice.type,
        description: `${templateDevice.description} [从模板 ${template.name} 复制]`,
        specifications: '',
        quantity: 1,
        status: '可用',
        nature: 'temporary',
        inputInterfaces: [],
        outputInterfaces: [],
        riskLevel: 'low',
        lastCheckDate: null,
        nextCheckDate: null,
        usageCount: 0,
        faultHistory: [],
        softwareList: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    });

    // 创建连接
    const newConnections = template.connections.map((conn: any) => ({
      id: `conn-${Date.now()}-${Math.random()}`,
      from: newDeviceIds.get(conn.from),
      to: newDeviceIds.get(conn.to),
      label: conn.label,
    }));

    // 创建新链路
    const newLinkage = {
      id: `linkage-${timestamp}`,
      name: name || `${template.name} (副本 ${timestamp})`,
      description: `从模板 ${template.name} 导入`,
      devices: newDevices.map((d: any) => ({
        id: d.id,
        name: d.name,
        type: d.type,
        position: { x: 200 + Math.random() * 300, y: 200 + Math.random() * 200 },
      })),
      connections: newConnections,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // 保存新链路
    linkages.unshift(newLinkage);
    await saveLinkages(linkages);

    // 如果需要，复制设备到设备库
    if (copyToDeviceLibrary) {
      const allDevices = [...devices, ...newDevices];
      await saveDevices(allDevices);
    }

    return NextResponse.json({ 
      success: true, 
      data: newLinkage,
      message: `成功导入链路模板，创建了 ${newDevices.length} 个设备和 ${newConnections.length} 个连接`
    });
  } catch (error) {
    console.error('Error importing linkage template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to import linkage template' },
      { status: 500 }
    );
  }
}
