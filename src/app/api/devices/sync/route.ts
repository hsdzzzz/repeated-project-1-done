import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { queryDevices, createDevice } from '@/lib/feishu-device';

const DATA_DIR = path.join(process.cwd(), 'data');
const DEVICES_FILE = path.join(DATA_DIR, 'devices.json');

async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function getLocalDevices(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(DEVICES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveLocalDevices(devices: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DEVICES_FILE, JSON.stringify(devices, null, 2), 'utf-8');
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
    console.error('设备同步失败:', error);
    return NextResponse.json(
      { success: false, error: `同步失败: ${error instanceof Error ? error.message : 'Unknown'}` },
      { status: 500 }
    );
  }
}

async function pushToFeishu() {
  const localDevices = await getLocalDevices();

  if (localDevices.length === 0) {
    return NextResponse.json({
      success: true,
      action: 'push',
      message: '本地设备库为空，无需同步',
      pushed: 0,
      skipped: 0,
    });
  }

  let pushed = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const device of localDevices) {
    try {
      await createDevice({
        name: device.name,
        type: device.type,
        model: device.specifications?.split('\n')[0] || '',
        location: '',
        system: '',
        entry_protocol: device.inputInterfaces?.map((i: any) => i.type).join(',') || '',
        exit_protocol: device.outputInterfaces?.map((i: any) => i.type).join(',') || '',
        status: device.status || '可用',
        remark: device.description || '',
      });
      pushed++;
    } catch (e: any) {
      skipped++;
      errors.push(`${device.name}: ${e.message}`);
    }
  }

  return NextResponse.json({
    success: true,
    action: 'push',
    message: `设备同步完成: 推送${pushed}条，跳过${skipped}条`,
    pushed,
    skipped,
    errors: errors.length > 0 ? errors : undefined,
  });
}

async function pullFromFeishu() {
  const feishuDevices = await queryDevices({}, 200);

  if (feishuDevices.length === 0) {
    return NextResponse.json({
      success: true,
      action: 'pull',
      message: '飞书设备库为空',
      pulled: 0,
    });
  }

  const mappedDevices = feishuDevices.map((fd, index) => ({
    id: Date.now() + index,
    name: fd.name,
    type: fd.type,
    description: fd.remark || '',
    specifications: fd.model || '',
    quantity: 1,
    status: fd.status || '可用',
    nature: 'temporary' as const,
    inputInterfaces: fd.entry_protocol ? fd.entry_protocol.split(',').filter(Boolean).map((t: string) => ({
      id: `in_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
      name: t.trim(),
      type: t.trim(),
      direction: 'input' as const,
      status: 'available' as const,
    })) : [],
    outputInterfaces: fd.exit_protocol ? fd.exit_protocol.split(',').filter(Boolean).map((t: string) => ({
      id: `out_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
      name: t.trim(),
      type: t.trim(),
      direction: 'output' as const,
      status: 'available' as const,
    })) : [],
    riskLevel: 'low' as const,
    lastCheckDate: null,
    nextCheckDate: null,
    usageCount: 0,
    faultHistory: [],
    softwareList: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  await saveLocalDevices(mappedDevices);

  return NextResponse.json({
    success: true,
    action: 'pull',
    message: `已从飞书拉取${mappedDevices.length}条设备数据到本地`,
    pulled: mappedDevices.length,
  });
}
