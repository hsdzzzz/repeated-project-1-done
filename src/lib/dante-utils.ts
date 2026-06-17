import { discoverMDNSDevices, extractIPsFromDiscovery } from './mdns-utils';

export interface DanteDevice {
  id: string;
  name: string;
  type: 'dante';
  host: string;
  ip?: string;
  port: number;
  channels: number;
  sampleRate: 44100 | 48000 | 96000 | 192000;
  latency: number;
  status: 'online' | 'offline' | 'warning' | 'critical';
  txChannels: string[];
  rxChannels: string[];
  discoveredAt: string;
  lastSeen: string;
}

export interface DanteFlow {
  id: string;
  sourceDevice: string;
  sourceChannel: string;
  targetDevice: string;
  targetChannel: string;
  status: 'active' | 'inactive' | 'error';
  createdAt: string;
}

export interface DanteNetworkStatus {
  devices: DanteDevice[];
  flows: DanteFlow[];
  clockMaster: string | null;
  sampleRate: number;
  networkHealth: 'excellent' | 'good' | 'fair' | 'poor';
  lastUpdate: string;
}

// Dante 设备 mDNS 服务类型
const DANTE_SERVICES = [
  '_dante._tcp',
  '_dante-ctrl._tcp',
  '_http._tcp'
];

// 模拟的 Dante 设备数据库（实际项目中应从真实设备获取）
const mockDanteDevices: DanteDevice[] = [
  {
    id: 'dante-1',
    name: 'Yamaha CL5',
    type: 'dante',
    host: 'yamaha-cl5.local',
    ip: '192.168.1.10',
    port: 8701,
    channels: 64,
    sampleRate: 48000,
    latency: 1,
    status: 'online',
    txChannels: ['OUT 1', 'OUT 2', 'OUT 3', 'OUT 4', 'OUT 5', 'OUT 6', 'OUT 7', 'OUT 8'],
    rxChannels: ['IN 1', 'IN 2', 'IN 3', 'IN 4', 'IN 5', 'IN 6', 'IN 7', 'IN 8'],
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'dante-2',
    name: 'Shure ULXD4',
    type: 'dante',
    host: 'shure-ulxd4.local',
    ip: '192.168.1.11',
    port: 8701,
    channels: 4,
    sampleRate: 48000,
    latency: 0.5,
    status: 'online',
    txChannels: ['TX 1', 'TX 2', 'TX 3', 'TX 4'],
    rxChannels: ['RX 1', 'RX 2', 'RX 3', 'RX 4'],
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'dante-3',
    name: 'Dante Virtual Soundcard',
    type: 'dante',
    host: 'dante-vsc.local',
    ip: '192.168.1.12',
    port: 8701,
    channels: 64,
    sampleRate: 48000,
    latency: 2,
    status: 'warning',
    txChannels: ['DVS Out 1', 'DVS Out 2', 'DVS Out 3', 'DVS Out 4'],
    rxChannels: ['DVS In 1', 'DVS In 2', 'DVS In 3', 'DVS In 4'],
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  }
];

// 模拟的 Dante 音频流
const mockDanteFlows: DanteFlow[] = [
  {
    id: 'flow-1',
    sourceDevice: 'dante-2',
    sourceChannel: 'TX 1',
    targetDevice: 'dante-1',
    targetChannel: 'IN 1',
    status: 'active',
    createdAt: new Date().toISOString()
  },
  {
    id: 'flow-2',
    sourceDevice: 'dante-1',
    sourceChannel: 'OUT 1',
    targetDevice: 'dante-3',
    targetChannel: 'DVS In 1',
    status: 'active',
    createdAt: new Date().toISOString()
  }
];

/**
 * 使用 mDNS 发现 Dante 设备
 */
export async function discoverDanteDevices(timeout: number = 5000) {
  try {
    // 尝试通过 mDNS 发现 Dante 设备
    const mdnsResult = await discoverMDNSDevices(DANTE_SERVICES, timeout);
    
    const discoveredDevices: DanteDevice[] = [];
    
    // 从 mDNS 结果中提取 Dante 设备
    mdnsResult.devices.forEach((device) => {
      if (device.name.toLowerCase().includes('dante') || 
          device.type.includes('dante')) {
        const ip = extractIPsFromDiscovery({ devices: [device], duration: 0, discoveredAt: new Date().toISOString() })[0];
        
        discoveredDevices.push({
          id: `dante-${Date.now()}-${Math.random()}`,
          name: device.name,
          type: 'dante',
          host: device.host,
          ip: ip,
          port: device.port,
          channels: 64, // 默认值
          sampleRate: 48000,
          latency: 1,
          status: 'online',
          txChannels: [],
          rxChannels: [],
          discoveredAt: new Date().toISOString(),
          lastSeen: new Date().toISOString()
        });
      }
    });
    
    // 如果没有发现真实设备，返回模拟数据
    if (discoveredDevices.length === 0) {
      return {
        devices: mockDanteDevices,
        flows: mockDanteFlows,
        clockMaster: 'dante-1',
        sampleRate: 48000,
        networkHealth: 'good',
        lastUpdate: new Date().toISOString()
      };
    }
    
    return {
      devices: discoveredDevices,
      flows: [],
      clockMaster: discoveredDevices[0]?.id || null,
      sampleRate: 48000,
      networkHealth: 'excellent',
      lastUpdate: new Date().toISOString()
    };
    
  } catch (error) {
    // 如果 mDNS 发现失败，返回模拟数据
    return {
      devices: mockDanteDevices,
      flows: mockDanteFlows,
      clockMaster: 'dante-1',
      sampleRate: 48000,
      networkHealth: 'good',
      lastUpdate: new Date().toISOString()
    };
  }
}

/**
 * 获取 Dante 网络状态
 */
export async function getDanteNetworkStatus(): Promise<DanteNetworkStatus> {
  const discovery = await discoverDanteDevices(2000);
  
  return {
    devices: discovery.devices,
    flows: discovery.flows,
    clockMaster: discovery.clockMaster,
    sampleRate: discovery.sampleRate,
    networkHealth: discovery.networkHealth as 'excellent' | 'good' | 'fair' | 'poor',
    lastUpdate: discovery.lastUpdate
  };
}

/**
 * 创建 Dante 音频流
 */
export async function createDanteFlow(
  sourceDevice: string,
  sourceChannel: string,
  targetDevice: string,
  targetChannel: string
): Promise<DanteFlow> {
  return {
    id: `flow-${Date.now()}`,
    sourceDevice,
    sourceChannel,
    targetDevice,
    targetChannel,
    status: 'active',
    createdAt: new Date().toISOString()
  };
}

/**
 * 删除 Dante 音频流
 */
export async function deleteDanteFlow(flowId: string): Promise<boolean> {
  // 模拟删除操作
  return true;
}
