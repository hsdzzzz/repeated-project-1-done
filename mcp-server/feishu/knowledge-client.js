const axios = require('axios');

const FEISHU_API_BASE = 'https://open.feishu.cn/open-apis';

const APP_ID = process.env.FEISHU_APP_ID;
const APP_SECRET = process.env.FEISHU_APP_SECRET;
const APP_TOKEN = process.env.FEISHU_KNOWLEDGE_APP_TOKEN || 'QoosbC6V7aTD4PsPR9xc9FXqnBg';
const TABLE_ID = process.env.FEISHU_KNOWLEDGE_TABLE_ID || 'tblvJT1qyOm6xoBL';

const FIELD_MAPPING = {
  code: 'fldb8YWzD6',
  title: 'fldMzbKLsC',
  content: 'fldknc6Mft',
  domain: 'fldbBQwSPL',
  sourceType: 'fldcEMh4jN',
  sourceName: 'fldTpFNeY2',
  sourceUrl: 'fldCuIwQbI',
  status: 'fldccjaJSn',
  reviewer: 'fldVn4DDAi',
  submitter: 'fldqHrz0OE',
  reviewNote: 'fldzYvtZAv',
  archiveReason: 'flditEP4i6',
  createdAt: 'fldIalrzrx',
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

async function queryKnowledge(filter = {}, limit = 50) {
  const data = await request('GET', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`);

  let records = data.items || [];

  if (filter.domain) {
    records = records.filter(r => r.fields['所属领域'] === filter.domain);
  }

  if (filter.status) {
    records = records.filter(r => r.fields['知识状态'] === filter.status);
  }

  if (filter.sourceType) {
    records = records.filter(r => r.fields['知识来源类型'] === filter.sourceType);
  }

  if (filter.keyword) {
    const kw = filter.keyword.toLowerCase();
    records = records.filter(r => {
      const title = (r.fields['知识标题'] || '').toLowerCase();
      const content = (r.fields['详细内容'] || '').toLowerCase();
      return title.includes(kw) || content.includes(kw);
    });
  }

  return records.slice(0, limit).map(r => ({
    id: r.record_id,
    code: r.fields['知识编号'] || '',
    title: r.fields['知识标题'] || '',
    content: r.fields['详细内容'] || '',
    domain: r.fields['所属领域'] || '',
    sourceType: r.fields['知识来源类型'] || '',
    sourceName: r.fields['来源名称'] || '',
    sourceUrl: r.fields['来源官网']?.link || r.fields['来源官网'] || '',
    status: r.fields['知识状态'] || '',
    reviewer: r.fields['审核人']?.[0]?.name || '',
    submitter: r.fields['提交人']?.[0]?.name || '',
    reviewNote: r.fields['审核意见'] || '',
    archiveReason: r.fields['归档原因'] || '',
    createdAt: r.fields['创建时间'] || '',
  }));
}

async function createKnowledge(knowledge) {
  const fields = {};

  if (knowledge.title) fields['知识标题'] = knowledge.title;
  if (knowledge.content) fields['详细内容'] = knowledge.content;
  if (knowledge.domain) fields['所属领域'] = knowledge.domain;
  if (knowledge.sourceType) fields['知识来源类型'] = knowledge.sourceType;
  if (knowledge.sourceName) fields['来源名称'] = knowledge.sourceName;
  if (knowledge.sourceUrl) fields['来源官网'] = { link: knowledge.sourceUrl, text: knowledge.sourceUrl };
  if (knowledge.status) fields['知识状态'] = knowledge.status;
  else fields['知识状态'] = '待审核';
  if (knowledge.reviewNote) fields['审核意见'] = knowledge.reviewNote;

  const data = await request('POST', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`, { fields });

  return {
    id: data.record.record_id,
    title: fields['知识标题'],
    success: true,
  };
}

async function updateKnowledge(recordId, updates) {
  const fields = {};

  if (updates.title) fields['知识标题'] = updates.title;
  if (updates.content) fields['详细内容'] = updates.content;
  if (updates.domain) fields['所属领域'] = updates.domain;
  if (updates.sourceType) fields['知识来源类型'] = updates.sourceType;
  if (updates.sourceName) fields['来源名称'] = updates.sourceName;
  if (updates.sourceUrl) fields['来源官网'] = { link: updates.sourceUrl, text: updates.sourceUrl };
  if (updates.status) fields['知识状态'] = updates.status;
  if (updates.reviewNote !== undefined) fields['审核意见'] = updates.reviewNote;

  await request('PUT', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records/${recordId}`, { fields });

  return { success: true, updated: Object.keys(updates) };
}

async function deleteKnowledge(recordId) {
  await request('DELETE', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records/${recordId}`);
  return { success: true };
}

async function getKnowledgeByTitle(title) {
  const records = await queryKnowledge({ keyword: title }, 50);
  return records.find(r => r.title === title) || null;
}

async function getDomains() {
  const data = await request('GET', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`);
  const domains = new Set();
  data.items?.forEach(r => {
    if (r.fields['所属领域']) {
      domains.add(r.fields['所属领域']);
    }
  });
  return Array.from(domains);
}

async function getSourceTypes() {
  const data = await request('GET', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`);
  const types = new Set();
  data.items?.forEach(r => {
    if (r.fields['知识来源类型']) {
      types.add(r.fields['知识来源类型']);
    }
  });
  return Array.from(types);
}

module.exports = {
  queryKnowledge,
  createKnowledge,
  updateKnowledge,
  deleteKnowledge,
  getKnowledgeByTitle,
  getDomains,
  getSourceTypes,
  FIELD_MAPPING,
};
