import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const DEVICES_FILE = path.join(DATA_DIR, 'devices.json');
const AUDIT_LOGS_FILE = path.join(DATA_DIR, 'audit-logs.json');

// 审计日志类型定义
interface AuditLog {
  id: string;
  action: 'create' | 'update' | 'delete';
  entity_type: 'device';
  entity_id: string | number;
  changes: Record<string, any>;
  timestamp: string;
}

// 接口类型定义
interface DeviceInterface {
  id: string;
  name: string;
  type: string;
  direction: 'input' | 'output';
  status: 'available' | 'in_use' | 'faulty';
  description?: string;
}

// 故障记录类型
interface FaultRecord {
  date: string;
  description: string;
  solution?: string;
}

// 软件信息类型
interface SoftwareInfo {
  id: string;
  name: string;
  version: string;
  status: string;
  license?: string;
  lastConfigSnapshot?: string;
}

// 设备类型定义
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
  // 硬件风险管理
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
  lastCheckDate?: string;
  nextCheckDate?: string;
  usageCount?: number;
  faultHistory?: FaultRecord[];
  // 软件信息
  softwareList?: SoftwareInfo[];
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

// 读取设备列表
async function getDevices(): Promise<Device[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(DEVICES_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    // 数据迁移：为旧数据添加新字段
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
    }));
  } catch {
    // 如果文件不存在，返回空数组
    return [];
  }
}

// 写入设备列表
async function saveDevices(devices: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DEVICES_FILE, JSON.stringify(devices, null, 2), 'utf-8');
}

// 读取审计日志
async function getAuditLogs(): Promise<AuditLog[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(AUDIT_LOGS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 保存审计日志
async function saveAuditLogs(logs: AuditLog[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(AUDIT_LOGS_FILE, JSON.stringify(logs, null, 2), 'utf-8');
}

// 记录审计日志
async function recordAuditLog(
  action: 'create' | 'update' | 'delete',
  entityId: string | number,
  changes: Record<string, any>
): Promise<void> {
  const logs = await getAuditLogs();
  const newLog: AuditLog = {
    id: Date.now().toString(),
    action,
    entity_type: 'device',
    entity_id: entityId,
    changes,
    timestamp: new Date().toISOString(),
  };
  logs.unshift(newLog); // 最新的在最前面
  await saveAuditLogs(logs);
}

// GET /api/devices - 获取设备列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const zoneId = searchParams.get('zone_id');
    const typeId = searchParams.get('type_id');

    let devices = await getDevices();

    // 如果指定了分区ID，只返回该分区内的设备
    if (zoneId) {
      devices = devices.filter((d: any) => 
        d.zone_id === Number(zoneId) || 
        (d.zones && d.zones.includes(Number(zoneId)))
      );
    }

    // 如果指定了类型ID，只返回该类型的设备
    if (typeId) {
      devices = devices.filter((d: any) => d.type_id === Number(typeId));
    }

    return NextResponse.json({ success: true, data: devices });
  } catch (error) {
    console.error('Error getting devices:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get devices' },
      { status: 500 }
    );
  }
}

// POST /api/devices - 创建设备
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      name, 
      type, 
      description, 
      specifications, 
      quantity, 
      status, 
      nature,
      inputInterfaces,
      outputInterfaces,
      selected_zones,
      // 硬件风险管理字段
      riskLevel,
      lastCheckDate,
      nextCheckDate,
      usageCount,
      faultHistory,
      // 软件信息字段
      softwareList
    } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Device name is required' },
        { status: 400 }
      );
    }

    const devices = await getDevices();
    const newDevice: Device = {
      id: Date.now(),
      name,
      type: type || '其他',
      description: description || '',
      specifications: specifications || '',
      quantity: quantity || 1,
      status: status || '可用',
      nature: nature || 'temporary',
      inputInterfaces: inputInterfaces || [],
      outputInterfaces: outputInterfaces || [],
      // 硬件风险管理
      riskLevel: riskLevel || 'low',
      lastCheckDate: lastCheckDate || null,
      nextCheckDate: nextCheckDate || null,
      usageCount: usageCount || 0,
      faultHistory: faultHistory || [],
      // 软件信息
      softwareList: softwareList || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    devices.push(newDevice);
    await saveDevices(devices);
    
    // 记录审计日志
    await recordAuditLog('create', newDevice.id, { device: newDevice });

    return NextResponse.json({ success: true, data: newDevice });
  } catch (error) {
    console.error('Error creating device:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create device' },
      { status: 500 }
    );
  }
}

// PUT /api/devices - 更新设备
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Device ID is required' },
        { status: 400 }
      );
    }

    const devices = await getDevices();
    const deviceIndex = devices.findIndex((d) => d.id === id);

    if (deviceIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Device not found' },
        { status: 404 }
      );
    }

    // 更新设备信息
    const oldDevice = { ...devices[deviceIndex] };
    devices[deviceIndex] = {
      ...devices[deviceIndex],
      ...updateData,
      updated_at: new Date().toISOString(),
    };

    await saveDevices(devices);
    
    // 记录审计日志
    await recordAuditLog('update', id, { old: oldDevice, new: devices[deviceIndex] });

    return NextResponse.json({ success: true, data: devices[deviceIndex] });
  } catch (error) {
    console.error('Error updating device:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update device' },
      { status: 500 }
    );
  }
}

// DELETE /api/devices - 删除设备
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Device ID is required' },
        { status: 400 }
      );
    }

    const devices = await getDevices();
    const deviceToDelete = devices.find((d) => d.id === Number(id));
    const filteredDevices = devices.filter((d) => d.id !== Number(id));

    if (devices.length === filteredDevices.length) {
      return NextResponse.json(
        { success: false, error: 'Device not found' },
        { status: 404 }
      );
    }

    await saveDevices(filteredDevices);
    
    // 记录审计日志
    if (deviceToDelete) {
      await recordAuditLog('delete', id, { device: deviceToDelete });
    }

    return NextResponse.json({ success: true, message: 'Device deleted successfully' });
  } catch (error) {
    console.error('Error deleting device:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete device' },
      { status: 500 }
    );
  }
}
