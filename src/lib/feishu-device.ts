import axios from 'axios';

const FEISHU_API_BASE = 'https://open.feishu.cn/open-apis';
const APP_ID = process.env.FEISHU_APP_ID;
const APP_SECRET = process.env.FEISHU_APP_SECRET;
const APP_TOKEN = process.env.FEISHU_DEVICE_APP_TOKEN || 'PRWvbHT0LaCQfZs0Xlqcug9NnCd';
const TABLE_ID = process.env.FEISHU_DEVICE_TABLE_ID || 'tblHycvuamXViN7g';

let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getTenantToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const response = await axios.post(
    `${FEISHU_API_BASE}/auth/v3/tenant_access_token/internal`,
    { app_id: APP_ID, app_secret: APP_SECRET },
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (response.data.code !== 0) {
    throw new Error(`飞书认证失败: ${response.data.msg}`);
  }

  cachedToken = response.data.tenant_access_token;
  tokenExpiry = Date.now() + (response.data.expire - 60) * 1000;
  return cachedToken!;
}

async function request(method: string, path: string, data: any = null) {
  const token = await getTenantToken();
  const config: any = {
    method,
    url: `${FEISHU_API_BASE}${path}`,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
  };

  if (data) {
    config.data = data;
  }

  const response = await axios(config);

  if (response.data.code !== 0) {
    throw new Error(`飞书 API 错误: ${response.data.msg} (code: ${response.data.code})`);
  }

  return response.data.data;
}

export interface FeishuDevice {
  id: string;
  name: string;
  type: string;
  model: string;
  location: string;
  system: string;
  entry_protocol: string;
  exit_protocol: string;
  status: string;
  remark: string;
  parent: string;
}

export interface DeviceFilter {
  type?: string;
  system?: string;
  status?: string;
}

export async function queryDevices(filter: DeviceFilter = {}, limit = 50): Promise<FeishuDevice[]> {
  try {
    const data = await request('GET', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`);

    let records = data.items || [];

    if (filter.type) {
      records = records.filter((r: any) => r.fields['设备类型'] === filter.type);
    }

    if (filter.system) {
      records = records.filter((r: any) => r.fields['所属系统'] === filter.system);
    }

    if (filter.status) {
      records = records.filter((r: any) => r.fields['设备状态'] === filter.status);
    }

    return records.slice(0, limit).map((r: any) => ({
      id: r.record_id,
      name: r.fields['设备名称'] || '',
      type: r.fields['设备类型'] || '',
      model: r.fields['型号'] || '',
      location: r.fields['安装位置'] || '',
      system: r.fields['所属系统'] || '',
      entry_protocol: r.fields['入口协议'] || '',
      exit_protocol: r.fields['出口协议'] || '',
      status: r.fields['设备状态'] || '',
      remark: r.fields['备注'] || '',
      parent: r.fields['上级关联设备'] || '',
    }));
  } catch (error) {
    console.error('查询飞书设备失败:', error);
    return [];
  }
}

export async function createDevice(device: Partial<FeishuDevice>): Promise<{ id: string; name: string; success: boolean }> {
  const fields: Record<string, any> = {};

  if (device.name) fields['设备名称'] = device.name;
  if (device.type) fields['设备类型'] = device.type;
  if (device.model) fields['型号'] = device.model;
  if (device.location) fields['安装位置'] = device.location;
  if (device.system) fields['所属系统'] = device.system;
  if (device.entry_protocol) fields['入口协议'] = device.entry_protocol;
  if (device.exit_protocol) fields['出口协议'] = device.exit_protocol;
  if (device.status) fields['设备状态'] = device.status;
  else fields['设备状态'] = '正常在用';
  if (device.remark) fields['备注'] = device.remark;

  const data = await request('POST', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`, { fields });

  return {
    id: data.record.record_id,
    name: fields['设备名称'],
    success: true,
  };
}

export async function getDeviceByName(name: string): Promise<FeishuDevice | null> {
  try {
    const devices = await queryDevices({}, 100);
    return devices.find(d => d.name === name) || null;
  } catch {
    return null;
  }
}
