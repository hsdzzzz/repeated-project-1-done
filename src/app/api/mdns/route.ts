import { NextRequest, NextResponse } from 'next/server';
import { 
  discoverMDNSDevices, 
  discoverDevicesByType,
  extractIPsFromDiscovery 
} from '@/lib/mdns-utils';

// POST - 发现 mDNS 设备
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      services, 
      deviceType,
      timeout = 5000,
      extractIPs = false
    } = body;
    
    let result;
    
    // 按设备类型发现
    if (deviceType) {
      result = await discoverDevicesByType(deviceType as any, timeout);
    }
    // 按自定义服务列表发现
    else if (services && Array.isArray(services)) {
      result = await discoverMDNSDevices(services, timeout);
    }
    // 发现所有设备
    else {
      result = await discoverMDNSDevices(undefined, timeout);
    }
    
    // 如果需要提取 IP
    if (extractIPs) {
      const ips = extractIPsFromDiscovery(result);
      return NextResponse.json({ 
        success: true, 
        data: {
          ...result,
          ips
        }
      });
    }
    
    return NextResponse.json({ success: true, data: result });
    
  } catch (error) {
    console.error('mDNS 发现失败:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'mDNS 发现失败', 
        details: error instanceof Error ? error.message : String(error) 
      },
      { status: 500 }
    );
  }
}

// GET - 获取支持的设备类型和服务列表
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      supportedDeviceTypes: [
        'camera',
        'audio',
        'video',
        'switcher',
        'computer',
        'printer',
        'all'
      ],
      commonServices: [
        '_http._tcp',
        '_https._tcp',
        '_ssh._tcp',
        '_rtsp._tcp',
        '_smb._tcp',
        '_airplay._tcp',
        '_raop._tcp',
        '_googlecast._tcp',
        '_sonos._tcp',
        '_axis-video._tcp',
        '_onvif._tcp',
        '_dlna._tcp',
        '_upnp._tcp'
      ]
    }
  });
}
