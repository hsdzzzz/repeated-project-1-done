import Bonjour from 'bonjour-service';

export interface DiscoveredDevice {
  name: string;
  type: string;
  protocol: 'tcp' | 'udp';
  host: string;
  port: number;
  addresses: string[];
  txt: Record<string, string>;
  discoveredAt: string;
}

export interface MDNSDiscoveryResult {
  devices: DiscoveredDevice[];
  duration: number;
  discoveredAt: string;
}

// 常见的设备服务类型
const COMMON_SERVICES = [
  '_http._tcp',
  '_https._tcp',
  '_ssh._tcp',
  '_rtsp._tcp',
  '_sftp-ssh._tcp',
  '_smb._tcp',
  '_afpovertcp._tcp',
  '_nfs._tcp',
  '_ftp._tcp',
  '_telnet._tcp',
  '_printer._tcp',
  '_ipp._tcp',
  '_airplay._tcp',
  '_raop._tcp',
  '_googlecast._tcp',
  '_sonos._tcp',
  '_bose-soundtouch._tcp',
  '_denon-avr._tcp',
  '_axis-video._tcp',
  '_onvif._tcp',
  '_dlna._tcp',
  '_upnp._tcp'
];

/**
 * 使用 mDNS/Bonjour 发现网络设备
 */
export async function discoverMDNSDevices(
  services: string[] = COMMON_SERVICES,
  timeout: number = 5000
): Promise<MDNSDiscoveryResult> {
  return new Promise((resolve) => {
    const devices: DiscoveredDevice[] = [];
    const seenDevices = new Set<string>();
    const startTime = Date.now();
    
    const bonjour = new Bonjour();
    
    // 对每个服务类型进行监听
    services.forEach((serviceType) => {
      const [type, protocol] = serviceType.split('.');
      if (!type || !protocol) return;
      
      const browser = bonjour.find({ 
        type: type.replace('_', ''), 
        protocol: protocol as 'tcp' | 'udp' 
      });
      
      browser.on('up', (service) => {
        const deviceKey = `${service.name}-${service.host}-${service.port}`;
        
        if (!seenDevices.has(deviceKey)) {
          seenDevices.add(deviceKey);
          
          devices.push({
            name: service.name,
            type: service.type,
            protocol: service.protocol as 'tcp' | 'udp',
            host: service.host,
            port: service.port,
            addresses: service.addresses || [],
            txt: service.txt || {},
            discoveredAt: new Date().toISOString()
          });
        }
      });
    });
    
    // 超时后停止并返回结果
    setTimeout(() => {
      bonjour.destroy();
      
      resolve({
        devices,
        duration: Date.now() - startTime,
        discoveredAt: new Date().toISOString()
      });
    }, timeout);
  });
}

/**
 * 发现特定类型的设备
 */
export async function discoverDevicesByType(
  deviceType: 'camera' | 'audio' | 'video' | 'switcher' | 'computer' | 'printer' | 'all' = 'all',
  timeout: number = 5000
): Promise<MDNSDiscoveryResult> {
  let services: string[];
  
  switch (deviceType) {
    case 'camera':
      services = ['_axis-video._tcp', '_onvif._tcp', '_rtsp._tcp'];
      break;
    case 'audio':
      services = ['_raop._tcp', '_sonos._tcp', '_bose-soundtouch._tcp', '_denon-avr._tcp'];
      break;
    case 'video':
      services = ['_airplay._tcp', '_googlecast._tcp', '_dlna._tcp', '_upnp._tcp'];
      break;
    case 'switcher':
      services = ['_http._tcp', '_telnet._tcp', '_ssh._tcp'];
      break;
    case 'computer':
      services = ['_smb._tcp', '_afpovertcp._tcp', '_ssh._tcp', '_sftp-ssh._tcp'];
      break;
    case 'printer':
      services = ['_printer._tcp', '_ipp._tcp'];
      break;
    default:
      services = COMMON_SERVICES;
  }
  
  return discoverMDNSDevices(services, timeout);
}

/**
 * 从发现的设备中提取 IP 地址
 */
export function extractIPsFromDiscovery(result: MDNSDiscoveryResult): string[] {
  const ips = new Set<string>();
  
  result.devices.forEach((device) => {
    device.addresses.forEach((addr) => {
      // 只提取 IPv4 地址
      if (addr.match(/^\d+\.\d+\.\d+\.\d+$/)) {
        ips.add(addr);
      }
    });
  });
  
  return Array.from(ips);
}
