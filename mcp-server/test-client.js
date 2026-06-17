require('dotenv').config();
const { queryDevices, createDevice, getDeviceByName } = require('./feishu/client');

async function test() {
  console.log('=== 测试飞书 API 客户端 ===\n');

  try {
    console.log('1. 查询设备列表...');
    const devices = await queryDevices({}, 5);
    console.log(`   成功！找到 ${devices.length} 个设备`);
    if (devices.length > 0) {
      console.log('   示例设备:', JSON.stringify(devices[0], null, 2));
    }

    console.log('\n2. 测试创建设备...');
    const testDevice = {
      name: '测试设备_MCP_' + Date.now(),
      type: '其他',
      system: '其他',
      entry_protocol: 'HDMI',
      status: '正常在用',
      remark: 'MCP Server 测试设备',
    };
    const result = await createDevice(testDevice);
    console.log('   创建设备成功:', JSON.stringify(result, null, 2));

    console.log('\n3. 查询刚创建的设备...');
    const found = await getDeviceByName(testDevice.name);
    console.log('   查询结果:', found ? '找到' : '未找到');

    console.log('\n=== 测试完成 ===');
  } catch (error) {
    console.error('测试失败:', error.message);
  }
}

test();
