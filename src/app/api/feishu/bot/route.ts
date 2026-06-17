import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

const FEISHU_APP_ID = process.env.FEISHU_APP_ID;
const FEISHU_APP_SECRET = process.env.FEISHU_APP_SECRET;

interface FeishuMessage {
  schema: string;
  header: {
    app_id: string;
    tenant_key: string;
    event_id: string;
    event_type: string;
    create_time: string;
    token: string;
    type: string;
  };
  event: {
    sender?: {
      sender_id: {
        open_id?: string;
        union_id?: string;
        user_id?: string;
      };
      sender_type: string;
      tenant_key: string;
    };
    message?: {
      message_id: string;
      root_id?: string;
      parent_id?: string;
      create_time: string;
      chat_id: string;
      chat_type: string;
      message_type: string;
      content: string;
    };
  };
}

let cachedToken = '';
let tokenExpiry = 0;

async function getTenantAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const response = await axios.post(
    'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    { app_id: FEISHU_APP_ID, app_secret: FEISHU_APP_SECRET }
  );

  if (response.data.code !== 0) {
    throw new Error(`获取token失败: ${response.data.msg}`);
  }

  cachedToken = response.data.tenant_access_token;
  tokenExpiry = Date.now() + (response.data.expire - 60) * 1000;
  return cachedToken;
}

async function sendMessage(chatId: string, content: string): Promise<void> {
  const token = await getTenantAccessToken();

  await axios.post(
    'https://open.feishu.cn/open-apis/im/v1/messages',
    {
      receive_id: chatId,
      msg_type: 'text',
      content: JSON.stringify({ text: content }),
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      params: {
        receive_id_type: 'chat_id',
      },
    }
  );
}

function extractTextContent(content: string): string {
  try {
    const parsed = JSON.parse(content);
    return parsed.text || content;
  } catch {
    return content;
  }
}

function getVenueMermaid(userMessage: string): string {
  // 检测用户提到的场地
  const venues = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级', '前台', '后台', '会议室', '教室', '操场', '体育馆'];
  const foundVenues = venues.filter(v => userMessage.includes(v));
  
  if (foundVenues.length === 0) {
    return '';
  }

  // 为每个场地生成Mermaid图
  const diagrams = foundVenues.map(venue => {
    return `【${venue}】信号链路图：
\`\`\`mermaid
flowchart LR
    A["🎤 音源输入"] --> B["🎚️ 调音台"]
    B --> C["📺 显示设备"]
    B --> D["🔊 音频输出"]
    C --> E["🖥️ 大屏/电视"]
\`\`\``;
  });

  return '\n\n' + diagrams.join('\n\n');
}

function generateResponse(userMessage: string): string {
  // 直接使用固定模板
  const mermaidPart = getVenueMermaid(userMessage);
  
  return `一、回答：
1.【麦】：待确认数量
2.【一年级】：可以在前台接和后台接入音视频源
3.【音视频】：可以声音和视频分部放，也可以同设备源放
4.【支架】：可以提供支架或者鹅颈麦
5.【显示器】：可以分别投屏，例如：大屏可以展示，电视可以计时

二、提问：
1.请您提供彩排流程，我来核实预期想法是否能落地
2.您是否需要技术支持？
3.如需支持请填写：http://beike.feishu.cn/share/base/form/shrcnTbi5Xh6DZorchX02RUSMcf
4.您对于设备有什么想要了解的可以随时提问
5.您对于一年级场地或者其他场地还有什么想要了解的可以随时追问
6.您有新的需求可以随时提。${mermaidPart}`;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const challenge = searchParams.get('challenge');

  if (challenge) {
    return NextResponse.json({ challenge });
  }

  return NextResponse.json({ code: 0, msg: 'Bot is running' });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 飞书 URL 验证
    if (body.schema === 'http.event.interactive') {
      const challenge = body.challenge;
      if (challenge) {
        return NextResponse.json({ code: 0, challenge });
      }
    }

    // 处理回调事件
    if (body.header?.event_type === 'im.message.receive_v1') {
      return handleMessageReceive(body);
    }

    return NextResponse.json({ code: 0, msg: 'success' });
  } catch (error) {
    console.error('处理请求失败:', error);
    return NextResponse.json(
      { code: 1, msg: error instanceof Error ? error.message : '处理失败' },
      { status: 500 }
    );
  }
}

async function handleMessageReceive(body: FeishuMessage) {
  try {
    if (!body.event?.message) {
      return NextResponse.json({ code: 0, msg: 'success' });
    }

    const message = body.event.message;

    if (message.message_type !== 'text') {
      await sendMessage(message.chat_id, '暂不支持该消息类型，请发送文字');
      return NextResponse.json({ code: 0, msg: 'success' });
    }

    const userMessage = extractTextContent(message.content);

    // 直接使用固定模板回复
    const response = generateResponse(userMessage);
    await sendMessage(message.chat_id, response);

    return NextResponse.json({ code: 0, msg: 'success' });
  } catch (error) {
    console.error('处理消息失败:', error);
    return NextResponse.json(
      { code: 1, msg: error instanceof Error ? error.message : '处理失败' },
      { status: 500 }
    );
  }
}
