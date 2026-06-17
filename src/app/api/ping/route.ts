import { NextRequest, NextResponse } from 'next/server';
import { pingHost, pingHosts, pingDevice, pingDevices } from '@/lib/ping-utils';
import fs from 'fs';
import path from 'path';

const DEVICES_FILE = path.join(process.cwd(), 'data', 'devices.json');

// POST - Ping 单个主机
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { host, hosts, deviceId, deviceIds } = body;
    
    // Ping 单个主机
    if (host) {
      const result = await pingHost(host);
      return NextResponse.json({ success: true, data: result });
    }
    
    // Ping 多个主机
    if (hosts && Array.isArray(hosts)) {
      const results = await pingHosts(hosts);
      return NextResponse.json({ success: true, data: results });
    }
    
    // Ping 单个设备
    if (deviceId) {
      const devices = JSON.parse(fs.readFileSync(DEVICES_FILE, 'utf-8'));
      const device = devices.find((d: any) => d.id === deviceId);
      
      if (!device) {
        return NextResponse.json(
          { success: false, error: '设备不存在' },
          { status: 404 }
        );
      }
      
      const result = await pingDevice(device);
      return NextResponse.json({ success: true, data: result });
    }
    
    // Ping 多个设备
    if (deviceIds && Array.isArray(deviceIds)) {
      const devices = JSON.parse(fs.readFileSync(DEVICES_FILE, 'utf-8'));
      const targetDevices = devices.filter((d: any) => deviceIds.includes(d.id));
      
      const results = await pingDevices(targetDevices);
      return NextResponse.json({ success: true, data: results });
    }
    
    return NextResponse.json(
      { success: false, error: '请提供 host、hosts、deviceId 或 deviceIds 参数' },
      { status: 400 }
    );
    
  } catch (error) {
    console.error('Ping 失败:', error);
    return NextResponse.json(
      { success: false, error: 'Ping 失败', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
