const {
  queryDevices,
  createDevice,
  createDevicesBatch,
  updateDevice,
  deleteDevice,
  getDeviceByName,
} = require('./client');

const TOOLS = [
  {
    name: 'feishu_query_devices',
    description: '查询飞书多维表格中的设备列表',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: '筛选条件',
          properties: {
            type: { type: 'string', description: '设备类型（编码器/解码器/显示器/音响/交换机/其他）' },
            system: { type: 'string', description: '所属系统（会议室系统/监控系统/录播系统/直播系统/其他）' },
            status: { type: 'string', description: '设备状态（正常在用/备用闲置/故障待修/停用封存）' },
          },
        },
        limit: { type: 'number', description: '最大返回数量（默认50）', default: 50 },
      },
    },
  },
  {
    name: 'feishu_create_device',
    description: '向飞书多维表格添加新设备',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '设备名称（必填）' },
        type: { type: 'string', description: '设备类型（编码器/解码器/显示器/音响/交换机/其他）' },
        model: { type: 'string', description: '型号' },
        location: { type: 'string', description: '安装位置' },
        system: { type: 'string', description: '所属系统（会议室系统/监控系统/录播系统/直播系统/其他）' },
        entry_protocol: { type: 'string', description: '入口协议（HDMI/DP/SDI/光纤/RJ45/其他）' },
        status: { type: 'string', description: '设备状态（正常在用/备用闲置/故障待修/停用封存），默认正常在用' },
        remark: { type: 'string', description: '备注' },
        parent: { type: 'string', description: '上级关联设备名称' },
      },
      required: ['name', 'type'],
    },
  },
  {
    name: 'feishu_create_devices_batch',
    description: '批量向飞书多维表格添加多个设备',
    inputSchema: {
      type: 'object',
      properties: {
        devices: {
          type: 'array',
          description: '设备数组',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: '设备名称（必填）' },
              type: { type: 'string', description: '设备类型（必填）' },
              model: { type: 'string', description: '型号' },
              location: { type: 'string', description: '安装位置' },
              system: { type: 'string', description: '所属系统' },
              entry_protocol: { type: 'string', description: '入口协议' },
              status: { type: 'string', description: '设备状态，默认正常在用' },
              remark: { type: 'string', description: '备注' },
              parent: { type: 'string', description: '上级关联设备名称' },
            },
            required: ['name', 'type'],
          },
        },
      },
      required: ['devices'],
    },
  },
  {
    name: 'feishu_update_device',
    description: '更新飞书多维表格中已有设备的信息',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '设备名称（用于定位设备）' },
        type: { type: 'string', description: '设备类型' },
        model: { type: 'string', description: '型号' },
        location: { type: 'string', description: '安装位置' },
        system: { type: 'string', description: '所属系统' },
        entry_protocol: { type: 'string', description: '入口协议' },
        status: { type: 'string', description: '设备状态' },
        remark: { type: 'string', description: '备注' },
        parent: { type: 'string', description: '上级关联设备名称' },
      },
      required: ['name'],
    },
  },
  {
    name: 'feishu_delete_device',
    description: '从飞书多维表格删除设备',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '设备名称' },
      },
      required: ['name'],
    },
  },
  {
    name: 'feishu_get_device',
    description: '根据设备名称查询单个设备的详细信息',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '设备名称' },
      },
      required: ['name'],
    },
  },
];

async function handleToolCall(name, args) {
  console.error(`[Feishu MCP] 调用工具: ${name}`, JSON.stringify(args).substring(0, 200));

  try {
    switch (name) {
      case 'feishu_query_devices': {
        const { filter, limit = 50 } = args;
        const devices = await queryDevices(filter || {}, limit);
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, count: devices.length, devices }, null, 2) }],
        };
      }

      case 'feishu_create_device': {
        const result = await createDevice(args);
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, ...result }, null, 2) }],
        };
      }

      case 'feishu_create_devices_batch': {
        const result = await createDevicesBatch(args.devices);
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              total: args.devices.length,
              created_count: result.created.length,
              failed_count: result.failed.length,
              created: result.created,
              failed: result.failed,
            }, null, 2),
          }],
        };
      }

      case 'feishu_update_device': {
        const { name: deviceName, ...updates } = args;
        const result = await updateDevice(deviceName, updates);
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, ...result }, null, 2) }],
        };
      }

      case 'feishu_delete_device': {
        const result = await deleteDevice(args.name);
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, ...result }, null, 2) }],
        };
      }

      case 'feishu_get_device': {
        const device = await getDeviceByName(args.name);
        if (!device) {
          return {
            content: [{ type: 'text', text: JSON.stringify({ success: false, error: '设备不存在' }, null, 2) }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, device }, null, 2) }],
        };
      }

      default:
        return {
          content: [{ type: 'text', text: `未知工具: ${name}` }],
          isError: true,
        };
    }
  } catch (error) {
    console.error(`[Feishu MCP] 工具执行错误: ${error.message}`);
    return {
      content: [{ type: 'text', text: `错误: ${error.message}` }],
      isError: true,
    };
  }
}

module.exports = {
  TOOLS,
  handleToolCall,
};
