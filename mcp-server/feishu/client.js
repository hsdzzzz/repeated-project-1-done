const axios = require('axios');

const FEISHU_API_BASE = 'https://open.feishu.cn/open-apis';

const APP_ID = process.env.FEISHU_APP_ID;
const APP_SECRET = process.env.FEISHU_APP_SECRET;
const APP_TOKEN = process.env.FEISHU_DEVICE_APP_TOKEN || 'PRWvbHT0LaCQfZs0Xlqcug9NnCd';
const TABLE_ID = process.env.FEISHU_DEVICE_TABLE_ID || 'tblHycvuamXViN7g';

const FIELD_MAPPING = {
  name: 'fldTBKohfy',
  type: 'fldjQ6fNwN',
  model: 'fld1gdOXbJ',
  location: 'fldXXlp1Fg',
  system: 'fldH1OMwY4',
  entry_protocol: 'fldBol8HmD',
  exit_protocol: 'fldWsj1bDp',
  status: 'fldP1Bd8FB',
  remark: 'fld4HtupQH',
  parent: 'fldcdDOJjn',
};

let cachedToken = null;
let tokenExpiry = 0;

async function getTenantToken() {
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
  return cachedToken;
}

function getHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${cachedToken}`,
  };
}

async function request(method, path, data = null) {
  const token = await getTenantToken();
  const config = {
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

async function queryDevices(filter = {}, limit = 50) {
  const path = `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`;
  const params = { page_size: Math.min(limit, 500) };

  const data = await request('GET', path, null);

  let records = data.items || [];

  if (filter.type) {
    records = records.filter(r =>
      r.fields['设备类型'] === filter.type
    );
  }

  if (filter.system) {
    records = records.filter(r =>
      r.fields['所属系统'] === filter.system
    );
  }

  if (filter.status) {
    records = records.filter(r =>
      r.fields['设备状态'] === filter.status
    );
  }

  return records.slice(0, limit).map(r => ({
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
}

async function createDevice(device) {
  const fields = {};

  if (device.name) fields['设备名称'] = device.name;
  if (device.type) fields['设备类型'] = device.type;
  if (device.model) fields['型号'] = device.model;
  if (device.location) fields['安装位置'] = device.location;
  if (device.system) fields['所属系统'] = device.system;
  if (device.entry_protocol) fields['入口协议'] = device.entry_protocol;
  if (device.exit_protocol) fields['出口协议'] = device.exit_protocol;
  if (device.status) fields['设备状态'] = device.status;
  else if (device.status === undefined) fields['设备状态'] = '正常在用';
  if (device.remark) fields['备注'] = device.remark;
  if (device.parent) fields['上级关联设备'] = device.parent;

  const path = `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`;
  const data = await request('POST', path, { fields });

  return {
    id: data.record.record_id,
    name: fields['设备名称'],
    success: true,
  };
}

async function createDevicesBatch(devices) {
  const results = [];
  const errors = [];

  for (const device of devices) {
    try {
      const result = await createDevice(device);
      results.push({ name: device.name, ...result });
    } catch (error) {
      errors.push({
        name: device.name,
        error: error.message,
      });
    }
  }

  return { created: results, failed: errors };
}

async function updateDevice(name, updates) {
  const records = await queryDevices({}, 100);
  const record = records.find(r => r.name === name);

  if (!record) {
    throw new Error(`设备不存在: ${name}`);
  }

  const fields = {};

  if (updates.type) fields['设备类型'] = updates.type;
  if (updates.model) fields['型号'] = updates.model;
  if (updates.location) fields['安装位置'] = updates.location;
  if (updates.system) fields['所属系统'] = updates.system;
  if (updates.entry_protocol) fields['入口协议'] = updates.entry_protocol;
  if (updates.exit_protocol) fields['出口协议'] = updates.exit_protocol;
  if (updates.status) fields['设备状态'] = updates.status;
  if (updates.remark !== undefined) fields['备注'] = updates.remark;
  if (updates.parent !== undefined) fields['上级关联设备'] = updates.parent;

  const path = `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records/${record.id}`;
  await request('PUT', path, { fields });

  return { success: true, name, updated: Object.keys(updates) };
}

async function deleteDevice(name) {
  const records = await queryDevices({}, 100);
  const record = records.find(r => r.name === name);

  if (!record) {
    throw new Error(`设备不存在: ${name}`);
  }

  const path = `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records/${record.id}`;
  await request('DELETE', path);

  return { success: true, name };
}

async function getDeviceByName(name) {
  const records = await queryDevices({}, 100);
  return records.find(r => r.name === name) || null;
}

module.exports = {
  queryDevices,
  createDevice,
  createDevicesBatch,
  updateDevice,
  deleteDevice,
  getDeviceByName,
  FIELD_MAPPING,
};
