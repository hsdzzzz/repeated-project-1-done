import axios from 'axios';

const FEISHU_API_BASE = 'https://open.feishu.cn/open-apis';
const APP_ID = process.env.FEISHU_APP_ID;
const APP_SECRET = process.env.FEISHU_APP_SECRET;
const APP_TOKEN = process.env.FEISHU_KNOWLEDGE_APP_TOKEN || 'QoosbC6V7aTD4PsPR9xc9FXqnBg';
const TABLE_ID = process.env.FEISHU_KNOWLEDGE_TABLE_ID || 'tblvJT1qyOm6xoBL';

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

export interface FeishuKnowledge {
  id: string;
  code: string;
  title: string;
  content: string;
  domain: string;
  sourceType: string;
  sourceName: string;
  sourceUrl: string;
  status: string;
  reviewer: string;
  submitter: string;
  reviewNote: string;
  createdAt: string;
}

export interface KnowledgeFilter {
  domain?: string;
  status?: string;
  keyword?: string;
}

export async function queryKnowledge(filter: KnowledgeFilter = {}, limit = 50): Promise<FeishuKnowledge[]> {
  try {
    const data = await request('GET', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`);

    let records = data.items || [];

    if (filter.domain) {
      records = records.filter((r: any) => r.fields['所属领域'] === filter.domain);
    }

    if (filter.status) {
      records = records.filter((r: any) => r.fields['知识状态'] === filter.status);
    }

    if (filter.keyword) {
      const kw = filter.keyword.toLowerCase();
      records = records.filter((r: any) => {
        const title = (r.fields['知识标题'] || '').toLowerCase();
        const content = (r.fields['详细内容'] || '').toLowerCase();
        return title.includes(kw) || content.includes(kw);
      });
    }

    return records.slice(0, limit).map((r: any) => ({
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
      createdAt: r.fields['创建时间'] || '',
    }));
  } catch (error) {
    console.error('查询飞书知识库失败:', error);
    return [];
  }
}

export async function createKnowledge(knowledge: Partial<FeishuKnowledge>): Promise<{ id: string; title: string; success: boolean }> {
  const fields: Record<string, any> = {};

  if (knowledge.title) fields['知识标题'] = knowledge.title;
  if (knowledge.content) fields['详细内容'] = knowledge.content;
  if (knowledge.domain) fields['所属领域'] = knowledge.domain;
  if (knowledge.sourceType) fields['知识来源类型'] = knowledge.sourceType;
  if (knowledge.sourceName) fields['来源名称'] = knowledge.sourceName;
  if (knowledge.sourceUrl) fields['来源官网'] = { link: knowledge.sourceUrl, text: knowledge.sourceUrl };
  if (knowledge.status) fields['知识状态'] = knowledge.status;
  else fields['知识状态'] = '待审核';

  const data = await request('POST', `/bitable/v1/apps/${APP_TOKEN}/tables/${TABLE_ID}/records`, { fields });

  return {
    id: data.record.record_id,
    title: fields['知识标题'],
    success: true,
  };
}

export async function getDomains(): Promise<string[]> {
  try {
    const knowledge = await queryKnowledge({}, 100);
    const domains = new Set<string>();
    knowledge.forEach(k => {
      if (k.domain) domains.add(k.domain);
    });
    return Array.from(domains);
  } catch {
    return [];
  }
}
