const path = require('path');
const fs = require('fs');

const PROJECT_ROOT = path.join(__dirname, '../../');
const DEVICES_PATH = path.join(PROJECT_ROOT, 'data', 'devices.json');
const DEVICE_TYPES_PATH = path.join(PROJECT_ROOT, 'data', 'device_types.json');

const TOOLS = [
  {
    name: 'query_local_devices',
    description: '查询本地设备库。根据关键词搜索设备名称、类型、描述等。适合查询具体设备信息。',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: '搜索关键词，将匹配设备名称、类型、描述',
        },
        type: {
          type: 'string',
          description: '按设备类型筛选（如：编码器、解码器、交换机、摄像头等）',
        },
        status: {
          type: 'string',
          description: '按设备状态筛选（如：可用、维修中、损坏）',
        },
        limit: {
          type: 'number',
          description: '最大返回数量，默认50',
          default: 50,
        },
      },
    },
  },
  {
    name: 'get_local_device_detail',
    description: '获取指定设备的详细信息，包括接口列表（输入/输出）、风险等级等。',
    inputSchema: {
      type: 'object',
      properties: {
        deviceName: {
          type: 'string',
          description: '设备名称（精确匹配）',
        },
      },
      required: ['deviceName'],
    },
  },
  {
    name: 'query_local_device_types',
    description: '查询本地设备类型分类列表。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

async function executeTool(name, args) {
  console.error(`[Local Devices Tools] 设备路径: ${DEVICES_PATH}`);

  try {
    let devices = [];
    
    if (fs.existsSync(DEVICES_PATH)) {
      const data = JSON.parse(fs.readFileSync(DEVICES_PATH, 'utf-8'));
      devices = data.devices || data.data || data || [];
    }

    switch (name) {
      case 'query_local_devices': {
        let results = devices;
        const keyword = (args.keyword || '').toLowerCase();
        const typeFilter = args.type;
        const statusFilter = args.status;
        const limit = args.limit || 50;

        // 关键词过滤
        if (keyword) {
          results = results.filter(d => {
            const name = (d.name || '').toLowerCase();
            const type = (d.type || '').toLowerCase();
            const desc = (d.description || '').toLowerCase();
            return name.includes(keyword) || type.includes(keyword) || desc.includes(keyword);
          });
        }

        // 类型过滤
        if (typeFilter) {
          results = results.filter(d => 
            (d.type || '').toLowerCase().includes(typeFilter.toLowerCase())
          );
        }

        // 状态过滤
        if (statusFilter) {
          results = results.filter(d => 
            (d.status || '').toLowerCase().includes(statusFilter.toLowerCase())
          );
        }

        // 限制数量
        results = results.slice(0, limit);

        return {
          count: results.length,
          total: devices.length,
          devices: results.map(d => ({
            id: d.id,
            name: d.name,
            type: d.type,
            description: d.description?.substring(0, 100) + (d.description?.length > 100 ? '...' : ''),
            status: d.status,
            riskLevel: d.riskLevel,
            inputInterfaces: d.inputInterfaces?.length || 0,
            outputInterfaces: d.outputInterfaces?.length || 0,
          }))
        };
      }

      case 'get_local_device_detail': {
        const deviceName = args.deviceName.toLowerCase();
        const device = devices.find(d => 
          (d.name || '').toLowerCase() === deviceName
        );

        if (!device) {
          return { error: `未找到设备: ${args.deviceName}` };
        }

        return {
          id: device.id,
          name: device.name,
          type: device.type,
          description: device.description,
          specifications: device.specifications,
          quantity: device.quantity,
          status: device.status,
          nature: device.nature,
          riskLevel: device.riskLevel,
          inputInterfaces: device.inputInterfaces || [],
          outputInterfaces: device.outputInterfaces || [],
          lastCheckDate: device.lastCheckDate,
          nextCheckDate: device.nextCheckDate,
          usageCount: device.usageCount || 0,
        };
      }

      case 'query_local_device_types': {
        const types = {};
        devices.forEach(d => {
          const t = d.type || '其他';
          if (!types[t]) types[t] = 0;
          types[t]++;
        });

        return {
          types: Object.entries(types).map(([name, count]) => ({ name, count })),
          total: devices.length,
        };
      }

      default:
        return { error: `未知工具: ${name}` };
    }
  } catch (error) {
    return { error: `读取设备库失败: ${error.message}` };
  }
}

module.exports = { TOOLS, executeTool };
