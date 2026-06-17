export interface DeviceNode {
  id: string;
  name: string;
  type: string;
  position: { x: number; y: number };
  ports: string[];
  ip?: string;
  mac?: string;
  firmware?: string;
  zone?: string;
  inTraffic?: string;
  outTraffic?: string;
  cpu?: string;
  memory?: string;
  temperature?: string;
  signal?: string;
  fps?: string;
  latency?: string;
  traffic?: string;
  status?: string;
  icon?: string;
  description?: string;
}

export interface LinkageConnection {
  id: string;
  from: string;
  to: string;
  label: string;
  type: string;
  color: string;
  lineStyle: 'solid' | 'dashed';
  arrowDirection: 'forward' | 'backward' | 'both';
}
