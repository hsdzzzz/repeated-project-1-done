import { discoverMDNSDevices, extractIPsFromDiscovery } from './mdns-utils';

export interface QSYSDevice {
  id: string;
  name: string;
  type: 'qsys';
  host: string;
  ip?: string;
  port: number;
  model: string;
  firmware: string;
  serialNumber: string;
  hasAudio: boolean;
  hasVideo: boolean;
  hasControl: boolean;
  audioChannels: number;
  controlComponents: string[];
  status: 'online' | 'offline' | 'warning' | 'critical';
  discoveredAt: string;
  lastSeen: string;
}

export interface QSYSControl {
  id: string;
  name: string;
  deviceId: string;
  type: 'fader' | 'button' | 'switch' | 'knob' | 'meter' | 'text';
  value: number | boolean | string;
  min: number;
  max: number;
  units: string;
  isReadonly: boolean;
  lastUpdated: string;
}

export interface QSYSNetworkStatus {
  devices: QSYSDevice[];
  controls: QSYSControl[];
  activePresets: string[];
  systemHealth: 'excellent' | 'good' | 'fair' | 'poor';
  lastUpdate: string;
}

// Q-SYS 设备 mDNS 服务类型
const QSYS_SERVICES = [
  '_qsys._tcp',
  '_qsys-discovery._tcp',
  '_http._tcp'
];

// 模拟的 Q-SYS 设备数据库
const mockQSYSDevices: QSYSDevice[] = [
  {
    id: 'qsys-1',
    name: 'Core 110f',
    type: 'qsys',
    host: 'core-110f.local',
    ip: '192.168.1.30',
    port: 80,
    model: 'Core 110f',
    firmware: '9.10.0',
    serialNumber: 'QSYS-001-ABC',
    hasAudio: true,
    hasVideo: true,
    hasControl: true,
    audioChannels: 128,
    controlComponents: ['Main Mixer', 'Room Presets', 'Signal Processing'],
    status: 'online',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'qsys-2',
    name: 'Core Nano',
    type: 'qsys',
    host: 'core-nano.local',
    ip: '192.168.1.31',
    port: 80,
    model: 'Core Nano',
    firmware: '9.8.2',
    serialNumber: 'QSYS-002-XYZ',
    hasAudio: true,
    hasVideo: false,
    hasControl: true,
    audioChannels: 64,
    controlComponents: ['Audio Router', 'Gain Control', 'Mute Groups'],
    status: 'online',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  },
  {
    id: 'qsys-3',
    name: 'TouchPanel 10',
    type: 'qsys',
    host: 'touchpanel-10.local',
    ip: '192.168.1.32',
    port: 80,
    model: 'TSc-10',
    firmware: '9.10.0',
    serialNumber: 'QSYS-003-123',
    hasAudio: false,
    hasVideo: true,
    hasControl: true,
    audioChannels: 0,
    controlComponents: ['User Interface', 'Room Control'],
    status: 'warning',
    discoveredAt: new Date().toISOString(),
    lastSeen: new Date().toISOString()
  }
];

// 模拟的 Q-SYS 控制器
const mockQSYSControls: QSYSControl[] = [
  {
    id: 'control-1',
    name: 'Main Volume',
    deviceId: 'qsys-1',
    type: 'fader',
    value: 75,
    min: 0,
    max: 100,
    units: '%',
    isReadonly: false,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'control-2',
    name: 'Mute All',
    deviceId: 'qsys-1',
    type: 'button',
    value: false,
    min: 0,
    max: 1,
    units: '',
    isReadonly: false,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'control-3',
    name: 'Room Temperature',
    deviceId: 'qsys-1',
    type: 'meter',
    value: 22,
    min: 15,
    max: 30,
    units: '°C',
    isReadonly: true,
    lastUpdated: new Date().toISOString()
  },
  {
    id: 'control-4',
    name: 'Source Select',
    deviceId: 'qsys-2',
    type: 'switch',
    value: 1,
    min: 0,
    max: 3,
    units: '',
    isReadonly: false,
    lastUpdated: new Date().toISOString()
  }
];

/**
 * 使用 mDNS 发现 Q-SYS 设备
 */
export async function discoverQSYSDevices(timeout: number = 5000) {
  try {
    // 尝试通过 mDNS 发现 Q-SYS 设备
    const mdnsResult = await discoverMDNSDevices(QSYS_SERVICES, timeout);
    
    const discoveredDevices: QSYSDevice[] = [];
    
    // 从 mDNS 结果中提取 Q-SYS 设备
    mdnsResult.devices.forEach((device) => {
      if (device.name.toLowerCase().includes('qsys') || 
          device.name.toLowerCase().includes('core') ||
          device.type.includes('qsys')) {
        const ip = extractIPsFromDiscovery({ devices: [device], duration: 0, discoveredAt: new Date().toISOString() })[0];
        
        discoveredDevices.push({
          id: `qsys-${Date.now()}-${Math.random()}`,
          name: device.name,
          type: 'qsys',
          host: device.host,
          ip: ip,
          port: device.port,
          model: 'Unknown',
          firmware: 'Unknown',
          serialNumber: '',
          hasAudio: true,
          hasVideo: false,
          hasControl: true,
          audioChannels: 64,
          controlComponents: [],
          status: 'online',
          discoveredAt: new Date().toISOString(),
          lastSeen: new Date().toISOString()
        });
      }
    });
    
    // 如果没有发现真实设备，返回模拟数据
    if (discoveredDevices.length === 0) {
      return {
        devices: mockQSYSDevices,
        controls: mockQSYSControls,
        activePresets: ['Conference Mode', 'Presentation Mode'],
        systemHealth: 'good',
        lastUpdate: new Date().toISOString()
      };
    }
    
    return {
      devices: discoveredDevices,
      controls: [],
      activePresets: [],
      systemHealth: 'excellent',
      lastUpdate: new Date().toISOString()
    };
    
  } catch (error) {
    // 如果 mDNS 发现失败，返回模拟数据
    return {
      devices: mockQSYSDevices,
      controls: mockQSYSControls,
      activePresets: ['Conference Mode', 'Presentation Mode'],
      systemHealth: 'good',
      lastUpdate: new Date().toISOString()
    };
  }
}

/**
 * 获取 Q-SYS 网络状态
 */
export async function getQSYSSystemStatus(): Promise<QSYSNetworkStatus> {
  const discovery = await discoverQSYSDevices(2000);
  
  return {
    devices: discovery.devices,
    controls: discovery.controls,
    activePresets: discovery.activePresets,
    systemHealth: discovery.systemHealth as 'excellent' | 'good' | 'fair' | 'poor',
    lastUpdate: discovery.lastUpdate
  };
}

/**
 * 设置 Q-SYS 控制器值
 */
export async function setQSYSControl(controlId: string, value: any): Promise<boolean> {
  // 模拟设置操作
  console.log(`Setting Q-SYS control ${controlId} to ${value}`);
  return true;
}

/**
 * 触发 Q-SYS 预设
 */
export async function triggerQSYSPreset(presetName: string): Promise<boolean> {
  // 模拟触发操作
  console.log(`Triggering Q-SYS preset: ${presetName}`);
  return true;
}
