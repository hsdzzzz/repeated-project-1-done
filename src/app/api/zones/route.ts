import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const ZONES_FILE = path.join(DATA_DIR, 'zones.json');

// 分区类型定义
interface Zone {
  id: number;
  name: string;
  selected_types: string[];
  device_ids?: number[];
  fixedDeviceIds?: number[];  // 关联的固定设备ID列表
  type: 'fixed' | 'temporary';
  created_at: string;
  updated_at: string;
}

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

// 读取分区列表
async function getZones(): Promise<Zone[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(ZONES_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    // 数据迁移：为旧数据添加新字段
    return parsed.map((z: any) => ({
      ...z,
      type: z.type || 'fixed',
      fixedDeviceIds: z.fixedDeviceIds || [],
    }));
  } catch {
    // 如果文件不存在，返回空数组
    return [];
  }
}

// 写入分区列表
async function saveZones(zones: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(ZONES_FILE, JSON.stringify(zones, null, 2), 'utf-8');
}

// GET /api/zones - 获取分区列表
export async function GET(request: NextRequest) {
  try {
    const zones = await getZones();
    return NextResponse.json({ success: true, data: zones });
  } catch (error) {
    console.error('Error getting zones:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get zones' },
      { status: 500 }
    );
  }
}

// POST /api/zones - 创建分区
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, selected_types, device_ids, type, fixedDeviceIds } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Zone name is required' },
        { status: 400 }
      );
    }

    const zones = await getZones();
    const newZone: Zone = {
      id: Date.now(),
      name,
      selected_types: selected_types || [],
      device_ids: device_ids || [],
      fixedDeviceIds: fixedDeviceIds || [],  // 关联的固定设备
      type: type || 'fixed',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    zones.push(newZone);
    await saveZones(zones);

    return NextResponse.json({ success: true, data: newZone });
  } catch (error) {
    console.error('Error creating zone:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create zone' },
      { status: 500 }
    );
  }
}

// PUT /api/zones - 更新分区
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Zone ID is required' },
        { status: 400 }
      );
    }

    const zones = await getZones();
    const zoneIndex = zones.findIndex((z) => z.id === id);

    if (zoneIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Zone not found' },
        { status: 404 }
      );
    }

    // 如果是添加设备到分区
    if (updateData.action === 'add_device' && updateData.device_id) {
      if (!zones[zoneIndex].device_ids) {
        zones[zoneIndex].device_ids = [];
      }
      if (!zones[zoneIndex].device_ids.includes(updateData.device_id)) {
        zones[zoneIndex].device_ids.push(updateData.device_id);
      }
    }
    // 如果是从分区删除设备
    else if (updateData.action === 'remove_device' && updateData.device_id) {
      if (zones[zoneIndex].device_ids) {
        zones[zoneIndex].device_ids = zones[zoneIndex].device_ids.filter(
          (did: number) => did !== updateData.device_id
        );
      }
    }
    // 其他常规更新
    else {
      zones[zoneIndex] = {
        ...zones[zoneIndex],
        ...updateData,
      };
    }

    zones[zoneIndex].updated_at = new Date().toISOString();
    await saveZones(zones);

    return NextResponse.json({ success: true, data: zones[zoneIndex] });
  } catch (error) {
    console.error('Error updating zone:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update zone' },
      { status: 500 }
    );
  }
}

// DELETE /api/zones - 删除分区
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Zone ID is required' },
        { status: 400 }
      );
    }

    const zones = await getZones();
    const filteredZones = zones.filter((z) => z.id !== Number(id));

    if (zones.length === filteredZones.length) {
      return NextResponse.json(
        { success: false, error: 'Zone not found' },
        { status: 404 }
      );
    }

    await saveZones(filteredZones);

    return NextResponse.json({ success: true, message: 'Zone deleted successfully' });
  } catch (error) {
    console.error('Error deleting zone:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete zone' },
      { status: 500 }
    );
  }
}
