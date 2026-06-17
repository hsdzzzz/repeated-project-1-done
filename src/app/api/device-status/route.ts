import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const DEVICE_STATUS_FILE = path.join(process.cwd(), 'data', 'device-status.json');

interface DeviceStatus {
  deviceId: number;
  deviceName: string;
  status: 'online' | 'offline' | 'warning' | 'critical';
  lastSeen: string;
  temperature: number | null;
  cpuUsage: number | null;
  alarms: Array<{
    id: string;
    level: 'info' | 'warning' | 'critical';
    title: string;
    message: string;
    time: string;
  }>;
}

function readDeviceStatus(): DeviceStatus[] {
  try {
    if (!fs.existsSync(DEVICE_STATUS_FILE)) {
      return [];
    }
    const data = fs.readFileSync(DEVICE_STATUS_FILE, 'utf-8');
    return JSON.parse(data) as DeviceStatus[];
  } catch (error) {
    console.error('读取设备状态失败:', error);
    return [];
  }
}

// GET - 获取设备状态列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('deviceId');
    
    let deviceStatus = readDeviceStatus();
    
    if (deviceId) {
      deviceStatus = deviceStatus.filter(d => d.deviceId === parseInt(deviceId));
    }
    
    return NextResponse.json({ success: true, data: deviceStatus });
  } catch (error) {
    console.error('获取设备状态失败:', error);
    return NextResponse.json(
      { success: false, error: '获取设备状态失败' },
      { status: 500 }
    );
  }
}
