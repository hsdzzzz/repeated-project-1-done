const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const PROJECT_ROOT = path.join(__dirname, '../../');
const KNOWLEDGE_PATH = path.join(PROJECT_ROOT, 'data', 'knowledge.json');
const DEVICES_PATH = path.join(PROJECT_ROOT, 'data', 'devices.json');
const ZONES_PATH = path.join(PROJECT_ROOT, 'data', 'zones.json');
const GRAPHIFY_CORPUS_DIR = path.join(PROJECT_ROOT, 'graphify-corpus', 'feishu-knowledge');
const GRAPHIFY_SCRIPT = path.join(PROJECT_ROOT, 'scripts', 'build-knowledge-graph.py');
const GRAPHIFY_OUTPUT = path.join(GRAPHIFY_CORPUS_DIR, 'graphify-out', 'graph.json');

const TOOLS = [
  {
    name: 'query_local_knowledge',
    description: '查询本地知识库。根据关键词搜索知识标题、内容、标签等。适合查询技术文档、配置说明等。',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: '搜索关键词，将匹配知识标题、内容、标签',
        },
        tag: {
          type: 'string',
          description: '按标签筛选',
        },
        limit: {
          type: 'number',
          description: '最大返回数量，默认20',
          default: 20,
        },
      },
    },
  },
  {
    name: 'get_local_knowledge_detail',
    description: '获取指定知识的详细内容。',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: '知识标题（精确匹配）',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'graphify_extract',
    description: '执行 graphify 提取脚本，将 graphify-corpus 中的文档解析为实体关系图谱。用于录入新知识后更新约束规则。当用户提供知识文档或网址并要求"录入本地知识库"时调用此工具。',
    inputSchema: {
      type: 'object',
      properties: {
        source: {
          type: 'string',
          description: '知识来源描述，如"百练赋飞书知识库"',
        },
      },
    },
  },
  {
    name: 'get_graphify_status',
    description: '查看当前 graphify 图谱状态，包括节点数量、连接数量、关联的文档列表。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'sync_devices_from_graph',
    description: '将 graphify 图谱中的设备实体同步到百练赋设备库，以及将文档内容同步到知识库。当用户说"同步到设备库"、"更新设备库"、"同步知识库"时调用此工具。',
    inputSchema: {
      type: 'object',
      properties: {
        confirm: {
          type: 'boolean',
          description: '确认执行同步（必须为 true）',
        },
      },
      required: ['confirm'],
    },
  },
];

async function executeTool(name, args) {
  console.error(`[Local Knowledge Tools] 知识库路径: ${KNOWLEDGE_PATH}`);

  try {
    let knowledge = [];

    if (fs.existsSync(KNOWLEDGE_PATH)) {
      const data = JSON.parse(fs.readFileSync(KNOWLEDGE_PATH, 'utf-8'));
      knowledge = data.knowledge || data.data || data || [];
    }

    switch (name) {
      case 'query_local_knowledge': {
        const keyword = (args.keyword || '').toLowerCase();
        const tagFilter = args.tag;
        const limit = args.limit || 20;

        let results = knowledge;

        // 关键词过滤
        if (keyword) {
          results = results.filter(k => {
            const title = (k.title || '').toLowerCase();
            const content = (k.content || '').toLowerCase();
            const tags = (k.tags || []).map(t => t.toLowerCase()).join(' ');
            return title.includes(keyword) || content.includes(keyword) || tags.includes(keyword);
          });
        }

        // 标签过滤
        if (tagFilter) {
          results = results.filter(k =>
            (k.tags || []).some(t => t.toLowerCase() === tagFilter.toLowerCase())
          );
        }

        // 限制数量
        results = results.slice(0, limit);

        return {
          count: results.length,
          total: knowledge.length,
          knowledge: results.map(k => ({
            id: k.id,
            title: k.title,
            content: k.content?.substring(0, 150) + (k.content?.length > 150 ? '...' : ''),
            tags: k.tags || [],
            createdAt: k.createdAt,
          }))
        };
      }

      case 'get_local_knowledge_detail': {
        const title = args.title.toLowerCase();
        const item = knowledge.find(k =>
          (k.title || '').toLowerCase() === title
        );

        if (!item) {
          return { error: `未找到知识: ${args.title}` };
        }

        return {
          id: item.id,
          title: item.title,
          content: item.content,
          tags: item.tags || [],
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        };
      }

      case 'graphify_extract': {
        console.error(`[Graphify Tools] 开始提取图谱，来源: ${args.source || '未指定'}`);

        // 检查脚本是否存在
        if (!fs.existsSync(GRAPHIFY_SCRIPT)) {
          return { error: `Graphify 脚本不存在: ${GRAPHIFY_SCRIPT}` };
        }

        // 检查语料目录
        if (!fs.existsSync(GRAPHIFY_CORPUS_DIR)) {
          return { error: `Graphify 语料目录不存在: ${GRAPHIFY_CORPUS_DIR}` };
        }

        // 获取当前文档列表
        const docs = fs.readdirSync(GRAPHIFY_CORPUS_DIR).filter(f => f.endsWith('.md'));
        console.error(`[Graphify Tools] 找到 ${docs.length} 个文档`);

        try {
          // 执行 graphify 提取脚本
          const output = execSync(`python "${GRAPHIFY_SCRIPT}"`, {
            encoding: 'utf8',
            timeout: 180000, // 3分钟超时
            maxBuffer: 10 * 1024 * 1024,
            cwd: PROJECT_ROOT,
          });

          console.error(`[Graphify Tools] 脚本执行完成`);

          // 检查输出文件
          if (fs.existsSync(GRAPHIFY_OUTPUT)) {
            const graphData = JSON.parse(fs.readFileSync(GRAPHIFY_OUTPUT, 'utf8'));
            const nodes = graphData.nodes || [];
            const links = graphData.links || [];

            return {
              success: true,
              message: `图谱提取成功`,
              stats: {
                nodes: nodes.length,
                links: links.length,
                documents: docs.length,
              },
              domains: [...new Set(nodes.map(n => n.domain).filter(Boolean))],
              sample: {
                nodes: nodes.slice(0, 3).map(n => n.label),
                links: links.slice(0, 3).map(l => `${l.source} → ${l.target}: ${l.relation}`),
              }
            };
          } else {
            return { error: '脚本执行完成但未生成图谱文件' };
          }
        } catch (err) {
          console.error(`[Graphify Tools] 执行失败: ${err.message}`);
          return { error: `Graphify 执行失败: ${err.message}` };
        }
      }

      case 'get_graphify_status': {
        if (!fs.existsSync(GRAPHIFY_OUTPUT)) {
          return {
            status: 'empty',
            message: '图谱文件不存在，请先运行 graphify_extract',
            documents: [],
            stats: { nodes: 0, links: 0 }
          };
        }

        try {
          const graphData = JSON.parse(fs.readFileSync(GRAPHIFY_OUTPUT, 'utf8'));
          const nodes = graphData.nodes || [];
          const links = graphData.links || [];

          // 获取文档列表
          const docs = fs.readdirSync(GRAPHIFY_CORPUS_DIR)
            .filter(f => f.endsWith('.md'))
            .map(f => f.replace('.md', ''));

          // 获取 manifest
          const manifestPath = path.join(GRAPHIFY_CORPUS_DIR, 'graphify-out', 'manifest.json');
          let lastSync = '未知';
          if (fs.existsSync(manifestPath)) {
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            const files = Object.keys(manifest);
            if (files.length > 0) {
              lastSync = new Date(manifest[files[0]].mtime * 1000).toLocaleString();
            }
          }

          return {
            status: 'ready',
            stats: {
              nodes: nodes.length,
              links: links.length,
              documents: docs.length,
            },
            domains: [...new Set(nodes.map(n => n.domain).filter(Boolean))],
            lastSync,
            documents: docs,
            sample: {
              nodes: nodes.slice(0, 5).map(n => ({ label: n.label, domain: n.domain })),
              links: links.slice(0, 5).map(l => ({ source: l.source, target: l.target, relation: l.relation })),
            }
          };
        } catch (err) {
          return { error: `读取图谱失败: ${err.message}` };
        }
      }

      case 'sync_devices_from_graph': {
        if (!args.confirm) {
          return { error: '请确认执行同步：sync_devices_from_graph({ confirm: true })' };
        }

        if (!fs.existsSync(GRAPHIFY_OUTPUT)) {
          return { error: '图谱文件不存在，请先运行 graphify_extract' };
        }

        try {
          const graphData = JSON.parse(fs.readFileSync(GRAPHIFY_OUTPUT, 'utf8'));
          const nodes = graphData.nodes || [];

          // ========== 1. 扫描场地（子文件夹） ==========
          const entries = fs.readdirSync(GRAPHIFY_CORPUS_DIR, { withFileTypes: true });
          const subdirs = entries.filter(e => e.isDirectory()).map(e => e.name);

          if (subdirs.length === 0) {
            return { error: '没有找到场地子文件夹，请在 graphify-corpus/feishu-knowledge/ 下创建场地文件夹（如 "A演播室"、"B机房"）' };
          }

          // 读取现有场地
          let zones = [];
          if (fs.existsSync(ZONES_PATH)) {
            zones = JSON.parse(fs.readFileSync(ZONES_PATH, 'utf8'));
          }

          // 确保场地存在，不存在则创建
          const zoneMap = new Map();
          for (const zoneName of subdirs) {
            let zone = zones.find(z => z.name === zoneName);
            if (!zone) {
              zone = {
                id: Date.now() + Math.random(),
                name: zoneName,
                selected_types: [],
                type: 'fixed',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              zones.push(zone);
            }
            zoneMap.set(zoneName, zone);
          }

          // 保存更新的场地列表
          fs.writeFileSync(ZONES_PATH, JSON.stringify(zones, null, 2), 'utf8');

          // ========== 2. 读取现有设备和知识库 ==========
          let existingDevices = [];
          if (fs.existsSync(DEVICES_PATH)) {
            const data = JSON.parse(fs.readFileSync(DEVICES_PATH, 'utf8'));
            existingDevices = Array.isArray(data) ? data : (data.devices || []);
          }

          let existingKnowledge = [];
          if (fs.existsSync(KNOWLEDGE_PATH)) {
            const data = JSON.parse(fs.readFileSync(KNOWLEDGE_PATH, 'utf8'));
            existingKnowledge = data.knowledge || data.data || data || [];
          }

          // 建立设备唯一性索引：场地+名字+IP -> 设备
          const deviceKeyMap = new Map();
          for (const dev of existingDevices) {
            const key = `${dev.zone_id || ''}-${dev.name || ''}-${dev.ip || ''}`.toLowerCase();
            deviceKeyMap.set(key, dev);
          }

          // ========== 3. 按场地扫描文档提取设备 ==========
          const newDevices = [];
          const processedFiles = new Set();

          for (const [zoneName, zone] of zoneMap.entries()) {
            const zoneDir = path.join(GRAPHIFY_CORPUS_DIR, zoneName);

            // 获取该场地下的所有 md 文件
            const mdFiles = fs.readdirSync(zoneDir).filter(f => f.endsWith('.md'));

            for (const mdFile of mdFiles) {
              const filePath = path.join(zoneDir, mdFile);
              const content = fs.readFileSync(filePath, 'utf8');

              // 从文件名推断设备名（去掉序号前缀）
              let deviceName = mdFile.replace(/^\d+-/, '').replace(/\.md$/, '');
              const titleMatch = content.match(/^#\s+(.+)$/m);
              if (titleMatch) {
                deviceName = titleMatch[1].trim();
              }

              // 提取 IP 地址
              const ipMatch = content.match(/\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/);
              const ip = ipMatch ? ipMatch[1] : '';

              // 提取其他参数
              const attrs = {};
              const specMatches = content.matchAll(/[-•]\s*([^:]+):\s*([^\n]+)/g);
              for (const match of specMatches) {
                attrs[match[1].trim()] = match[2].trim();
              }

              // 设备唯一性 key：场地+名字+IP
              const key = `${zone.id}-${deviceName}-${ip}`.toLowerCase();

              if (deviceKeyMap.has(key)) {
                // 设备已存在，补充缺失的参数
                const existingDev = deviceKeyMap.get(key);
                let updated = false;
                for (const [k, v] of Object.entries(attrs)) {
                  if (k && v && !existingDev.specifications?.includes(`${k}: ${v}`)) {
                    existingDev.specifications = existingDev.specifications || '';
                    if (!existingDev.specifications.includes(k)) {
                      existingDev.specifications += `; ${k}: ${v}`;
                      updated = true;
                    }
                  }
                }
                if (updated) {
                  existingDev.updated_at = new Date().toISOString();
                }
              } else {
                // 新设备
                const newDev = {
                  id: Date.now() + Math.random(),
                  name: deviceName,
                  type: detectDeviceType(deviceName),
                  ip,
                  zone_id: zone.id,
                  description: `来源：${zoneName}/${mdFile}`,
                  specifications: Object.entries(attrs).map(([k, v]) => `${k}: ${v}`).join('; '),
                  quantity: 1,
                  status: '可用',
                  nature: 'fixed',
                  inputInterfaces: [],
                  outputInterfaces: [],
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                existingDevices.push(newDev);
                deviceKeyMap.set(key, newDev);
                newDevices.push(newDev);
              }

              processedFiles.add(`${zoneName}/${mdFile}`);
            }
          }

          // ========== 4. 同步文档到知识库 ==========
          const existingKnowledgeTitles = new Set(existingKnowledge.map(k => k.title));
          let newKnowledgeCount = 0;

          for (const [zoneName, zone] of zoneMap.entries()) {
            const zoneDir = path.join(GRAPHIFY_CORPUS_DIR, zoneName);
            const mdFiles = fs.readdirSync(zoneDir).filter(f => f.endsWith('.md'));

            for (const mdFile of mdFiles) {
              const filePath = path.join(zoneDir, mdFile);
              const content = fs.readFileSync(filePath, 'utf8');
              const titleMatch = content.match(/^#\s+(.+)$/m);
              const title = titleMatch ? titleMatch[1].trim() : mdFile.replace('.md', '');

              if (!existingKnowledgeTitles.has(title)) {
                existingKnowledge.push({
                  id: Date.now() + Math.random(),
                  title: `[${zoneName}] ${title}`,
                  content: content.slice(0, 5000),
                  tags: ['graphify-sync', zoneName],
                  createdAt: new Date().toISOString(),
                });
                newKnowledgeCount++;
                existingKnowledgeTitles.add(title);
              }
            }
          }

          // ========== 5. 写入文件 ==========
          fs.writeFileSync(DEVICES_PATH, JSON.stringify(existingDevices, null, 2), 'utf8');
          fs.writeFileSync(KNOWLEDGE_PATH, JSON.stringify({ knowledge: existingKnowledge }, null, 2), 'utf8');

          return {
            success: true,
            message: '同步完成',
            stats: {
              zones: zoneMap.size,
              zoneNames: [...zoneMap.keys()],
              newDevices: newDevices.length,
              totalDevices: existingDevices.length,
              newKnowledge: newKnowledgeCount,
              totalKnowledge: existingKnowledge.length,
            },
            newDevices: newDevices.slice(0, 5).map(d => ({ name: d.name, zone_id: d.zone_id })),
          };
        } catch (err) {
          console.error(`[Graphify Tools] 同步失败: ${err.message}`);
          return { error: `同步失败: ${err.message}` };
        }
      }

      default:
        return { error: `未知工具: ${name}` };
    }
  } catch (error) {
    return { error: `读取知识库失败: ${error.message}` };
  }
}

// 根据设备名称推断类型
function detectDeviceType(name) {
  const n = name.toLowerCase();
  if (/摄像机|camera|摄影机/i.test(n)) return 'camera';
  if (/编码器|encoder/i.test(n)) return 'encoder';
  if (/解码器|decoder/i.test(n)) return 'decoder';
  if (/交换机|switch/i.test(n)) return 'switch';
  if (/路由器|router/i.test(n)) return 'router';
  if (/麦克风|话筒|mic/i.test(n)) return 'mic';
  if (/调音台|mixer/i.test(n)) return 'mixer';
  if (/监视器|monitor|显示器/i.test(n)) return 'monitor';
  if (/采集卡|capture/i.test(n)) return 'capture';
  if (/服务器|server/i.test(n)) return 'server';
  if (/电脑|pc|computer/i.test(n)) return 'computer';
  if (/投影|projector/i.test(n)) return 'projector';
  if (/电视|tv|television/i.test(n)) return 'tv';
  return 'unknown';
}

module.exports = { TOOLS, executeTool };
