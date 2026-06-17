import { discoverMDNSDevices, extractIPsFromDiscovery } from './mdns-utils';

export interface NDIDevice {
  id: string;
  name: string;
  type: 'ndi';
  host: string;
  ip?: string;
  port: number;
  resolution: string;
  frameRate: number;
  hasVideo: boolean;
  hasAudio: boolean;
  audioChannels: number;
  status: 'online' | 'offline' | 'warning' | 'critical';
  discoveredAt: string;
  lastSeen: string;
}

export interface NDISource {
  id: string;
  name: string;
  deviceId: string;
  url: string;
  resolution: string;
  frameRate: number;
  isActive: boolean;
  connectedClients: number;
  bandwidthUsed: number; // Mbps
}

export interface NDINetworkStatus {
  devices: NDIDevice[];
  sources: NDISource[];
  totalBandwidth: number; // Mbps
  activeSources: number;
  networkHealth: 'excellent' | 'good' | 'fair' | 'poor';
  lastUpdate: string;
}

// NDI 设备 mDNS 服务类型
const NDI_SERVICES = [
  '_ndi._tcp',
  '_ndi-discovery._tcp',
  '_http._tcp'
];

// 模拟的 NDI 设备数据库
const mockNDIDevices: NDIDevice[] = [
  {
    id: 'ndi-1',
    name: 'PTZ Camera 1',
    type: 'ndi',
    host: 'ptz-camera-1.local',
    ip: '192.168.1.20',
    port: 5960,
    resolution: '1920x1080',
    frameRate: 60,
    hasVideo: true,
    hasAudio: true,
    audioChannels: 2,
    status: 'online',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'ndi-2',
    name: 'Switcher Output',
    type: 'ndi',
    host: 'switcher-output.local',
    ip: '192.168.1.21',
    port: 5960,
    resolution: '1920x1080',
    frameRate: 59.94,
    hasVideo: true,
    hasAudio: true,
    audioChannels: 16,
    status: 'online',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'ndi-3',
    name: 'OBS Studio',
    type: 'ndi',
    host: 'obs-studio.local',
    ip: '192.168.1.22',
    port: 5960,
    resolution: '1280x720',
    frameRate: 30,
    hasVideo: true,
    hasAudio: true,
    audioChannels: 2,
    status: 'warning',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  }
];

// 模拟的 NDI 源
const mockNDISources: NDISource[] = [
  {
    id: 'source-1',
    name: 'PTZ Camera 1 (Program)',
    deviceId: 'ndi-1',
    url: 'ndi://ptz-camera-1.local/PTZ%20Camera%201',
    resolution: '1920x1080',
    frameRate: 60,
    isActive: true,
    connectedClients: 2,
    bandwidthUsed: 120
  },
  {
    id: 'source-2',
    name: 'Switcher Output (PGM)',
    deviceId: 'ndi-2',
    url: 'ndi://switcher-output.local/Switcher%20Output',
    resolution: '1920x1080',
    frameRate: 59.94,
    isActive: true,
    connectedClients: 5,
    bandwidthUsed: 150
  },
  {
    id: 'source-3',
    name: 'OBS Preview',
    deviceId: 'ndi-3',
    url: 'ndi://obs-studio.local/OBS%20Preview',
    resolution: '1280x720',
    frameRate: 30,
    isActive: false,
    connectedClients: 0,
    bandwidthUsed: 0
  }
];

/**
 * 使用 mDNS 发现 NDI 设备
 */
export async function discoverNDIDevices(timeout: number = 5000) {
  try {
    // 尝试通过 mDNS 发现 NDI 设备
    const mdnsResult = await discoverMDNSDevices(NDI_SERVICES, timeout);
    
    const discoveredDevices: NDIDevice[] = [];
    
    // 从 mDNS 结果中提取 NDI 设备
    mdnsResult.devices.forEach((device) => {
      if (device.name.toLowerCase().includes('ndi') || 
          device.type.includes('ndi')) {
        const ip = extractIPsFromDiscovery({ devices: [device], duration: 0, discoveredAt: new Date().toISOString() })[0];
        
        discoveredDevices.push({
          id: `ndi-${Date.now()}-${Math.random()}`,
          name: device.name,
          type: 'ndi',
          host: device.host,
          ip: ip,
          port: device.port,
          resolution: '1920x1080',
          frameRate: 60,
          hasVideo: true,
          hasAudio: true,
          audioChannels: 2,
          status: 'online',
          discoveredAt: new Date().toISOString(),
          lastSeen: new Date().toISOString()
        });
      }
    });
    
    // 如果没有发现真实设备，返回模拟数据
    if (discoveredDevices.length === 0) {
      return {
        devices: mockNDIDevices,
        sources: mockNDISources,
        totalBandwidth: 270,
        activeSources: 2,
        networkHealth: 'good',
        lastUpdate: new Date().toISOString()
      };
    }
    
    return {
      devices: discoveredDevices,
      sources: [],
      totalBandwidth: 0,
      activeSources: 0,
      networkHealth: 'excellent',
      lastUpdate: new Date().toISOString()
    };
    
  } catch (error) {
    // 如果 mDNS 发现失败，返回模拟数据
    return {
      devices: mockNDIDevices,
      sources: mockNDISources,
      totalBandwidth: 270,
      activeSources: 2,
      networkHealth: 'good',
      lastUpdate: new Date().toISOString()
    };
  }
}

/**
 * 获取 NDI 网络状态
 */
export async function getNDINetworkStatus(): Promise<NDINetworkStatus> {
  const discovery = await discoverNDIDevices(2000);
  
  return {
    devices: discovery.devices,
    sources: discovery.sources,
    totalBandwidth: discovery.totalBandwidth,
    activeSources: discovery.activeSources,
    networkHealth: discovery.networkHealth as 'excellent' | 'good' | 'fair' | 'poor',
    lastUpdate: discovery.lastUpdate
  };
}

/**
 * 开始接收 NDI 源
 */
export async function startReceivingSource(sourceId: string): Promise<boolean> {
  // 模拟接收操作
  return true;
}

/**
 * 停止接收 NDI 源
 */
export async function stopReceivingSource(sourceId: string): Promise<boolean> {
  // 模拟停止操作
  return true;
}
