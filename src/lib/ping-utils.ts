import ping from 'ping';

export interface PingResult {
  host: string;
  alive: boolean;
  latency?: number;
  error?: string;
}

export interface DevicePingResult {
  deviceId: number;
  deviceName: string;
  host: string;
  alive: boolean;
  latency?: number;
  error?: string;
  timestamp: string;
}

/**
 * 对单个主机进行 ICMP Ping 探测
 */
export async function pingHost(host: string): Promise<PingResult> {
  try {
    const result = await ping.promise.probe(host, {
      timeout: 5,
      extra: ['-c', '1']
    });
    
    return {
      host,
      alive: result.alive,
      latency: result.time ?? undefined
    };
  } catch (error) {
    return {
      host,
      alive: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * 对多个主机进行批量 ICMP Ping 探测
 */
export async function pingHosts(hosts: string[]): Promise<PingResult[]> {
  const results = await Promise.all(
    hosts.map(host => pingHost(host))
  );
  return results;
}

/**
 * 对设备进行 Ping 探测（需要设备有 IP/hostname 字段）
 */
export async function pingDevice(
  device: { id: number; name: string; ip?: string; hostname?: string; network_address?: string }
): Promise<DevicePingResult> {
  const host = device.ip || device.hostname || device.network_address;
  
  if (!host) {
    return {
      deviceId: device.id,
      deviceName: device.name,
      host: '',
      alive: false,
      error: '设备没有 IP/hostname 信息',
      timestamp: new Date().toISOString()
    };
  }
  
  const pingResult = await pingHost(host);
  
  return {
    deviceId: device.id,
    deviceName: device.name,
    host,
    alive: pingResult.alive,
    latency: pingResult.latency,
    error: pingResult.error,
    timestamp: new Date().toISOString()
  };
}

/**
 * 对多个设备进行批量 Ping 探测
 */
export async function pingDevices(
  devices: Array<{ id: number; name: string; ip?: string; hostname?: string; network_address?: string }>
): Promise<DevicePingResult[]> {
  const results = await Promise.all(
    devices.map(device => pingDevice(device))
  );
  return results;
}
