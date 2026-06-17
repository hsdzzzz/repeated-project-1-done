from langchain.tools import tool
from coze_coding_utils.log.write_log import request_context
from coze_coding_utils.runtime_ctx.context import new_context
import requests
import os
import json


def get_local_api_base() -> str:
    """获取本地API基础URL"""
    port = os.getenv('DEPLOY_RUN_PORT', '5000')
    return f"http://localhost:{port}"


@tool
def create_connection(
    source_device_id: int,
    source_device_name: str,
    source_interface_id: str,
    source_interface_name: str,
    target_device_id: int,
    target_device_name: str,
    target_interface_id: str,
    target_interface_name: str,
    linkage_id: int
) -> str:
    """
    创建一条设备连接关系，将源设备的接口连接到目标设备的接口。
    
    Args:
        source_device_id: 源设备ID（数字）
        source_device_name: 源设备名称
        source_interface_id: 源接口ID（字符串）
        source_interface_name: 源接口名称
        target_device_id: 目标设备ID（数字）
        target_device_name: 目标设备名称
        target_interface_id: 目标接口ID（字符串）
        target_interface_name: 目标接口名称
        linkage_id: 归属链路ID（数字），同一条链路的连接关系使用相同的linkage_id
    
    Returns:
        创建结果
    """
    ctx = request_context.get() or new_context(method="create_connection")
    
    try:
        api_base = get_local_api_base()
        
        response = requests.post(
            f"{api_base}/api/connections",
            json={
                "sourceDeviceId": source_device_id,
                "sourceDeviceName": source_device_name,
                "sourceInterfaceId": source_interface_id,
                "sourceInterfaceName": source_interface_name,
                "targetDeviceId": target_device_id,
                "targetDeviceName": target_device_name,
                "targetInterfaceId": target_interface_id,
                "targetInterfaceName": target_interface_name,
                "linkageId": linkage_id
            },
            timeout=10
        )
        
        if response.status_code == 200:
            result = response.json()
            if result.get('success'):
                data = result.get('data', {})
                return f"✅ 连接创建成功！\n连接ID: {data.get('id')}\n{source_device_name} ({source_interface_name}) → {target_device_name} ({target_interface_name})\n链路ID: {linkage_id}"
            else:
                return f"❌ 连接创建失败: {result.get('error', '未知错误')}"
        else:
            return f"❌ 连接创建失败，HTTP状态码: {response.status_code}"
    
    except requests.exceptions.RequestException as e:
        return f"❌ 连接创建异常: {str(e)}"


@tool
def get_connections(linkage_id: int = None, source_device_id: int = None, target_device_id: int = None) -> str:
    """
    查询连接关系列表，支持按链路ID、源设备ID、目标设备ID筛选。
    
    Args:
        linkage_id: 链路ID（可选），查询指定链路的所有连接
        source_device_id: 源设备ID（可选），查询从该设备出发的连接
        target_device_id: 目标设备ID（可选），查询到达该设备的连接
    
    Returns:
        连接关系列表
    """
    ctx = request_context.get() or new_context(method="get_connections")
    
    try:
        api_base = get_local_api_base()
        
        params = {}
        if linkage_id is not None:
            params['linkageId'] = linkage_id
        if source_device_id is not None:
            params['sourceDeviceId'] = source_device_id
        if target_device_id is not None:
            params['targetDeviceId'] = target_device_id
        
        response = requests.get(
            f"{api_base}/api/connections",
            params=params,
            timeout=10
        )
        
        if response.status_code == 200:
            result = response.json()
            if result.get('success'):
                connections = result.get('data', [])
                if not connections:
                    return "未找到连接关系"
                
                result_parts = [f"【连接关系列表 - 共{len(connections)}条】\n"]
                
                for idx, conn in enumerate(connections, 1):
                    result_parts.append(
                        f"{idx}. {conn.get('sourceDeviceName')} ({conn.get('sourceInterfaceName')}) "
                        f"→ {conn.get('targetDeviceName')} ({conn.get('targetInterfaceName')})"
                    )
                    result_parts.append(f"   连接ID: {conn.get('id')}, 链路ID: {conn.get('linkageId')}\n")
                
                return "\n".join(result_parts)
            else:
                return f"❌ 查询失败: {result.get('error', '未知错误')}"
        else:
            return f"❌ 查询失败，HTTP状态码: {response.status_code}"
    
    except requests.exceptions.RequestException as e:
        return f"❌ 查询异常: {str(e)}"


@tool
def delete_connection(connection_id: int = None, linkage_id: int = None) -> str:
    """
    删除连接关系，可以删除单个连接或整条链路的所有连接。
    
    Args:
        connection_id: 连接ID（可选），删除单个连接
        linkage_id: 链路ID（可选），删除该链路的所有连接
    
    Returns:
        删除结果
    """
    ctx = request_context.get() or new_context(method="delete_connection")
    
    if connection_id is None and linkage_id is None:
        return "❌ 请提供 connection_id 或 linkage_id 中的至少一个"
    
    try:
        api_base = get_local_api_base()
        
        params = {}
        if connection_id is not None:
            params['id'] = connection_id
        if linkage_id is not None:
            params['linkageId'] = linkage_id
        
        response = requests.delete(
            f"{api_base}/api/connections",
            params=params,
            timeout=10
        )
        
        if response.status_code == 200:
            result = response.json()
            if result.get('success'):
                if connection_id:
                    return f"✅ 连接 {connection_id} 删除成功"
                else:
                    return f"✅ 链路 {linkage_id} 的所有连接删除成功"
            else:
                return f"❌ 删除失败: {result.get('error', '未知错误')}"
        else:
            return f"❌ 删除失败，HTTP状态码: {response.status_code}"
    
    except requests.exceptions.RequestException as e:
        return f"❌ 删除异常: {str(e)}"


@tool
def create_linkage_connections(linkage_id: int, connections: str) -> str:
    """
    批量创建一条链路的多条连接关系，一次性创建完整链路。
    
    Args:
        linkage_id: 链路ID（数字），这条链路的所有连接都使用相同的linkage_id
        connections: 连接列表JSON字符串，格式：
            [
              {
                "sourceDeviceId": 1,
                "sourceDeviceName": "设备A",
                "sourceInterfaceId": "iface-1",
                "sourceInterfaceName": "输出1",
                "targetDeviceId": 2,
                "targetDeviceName": "设备B",
                "targetInterfaceId": "iface-2",
                "targetInterfaceName": "输入1"
              },
              ...
            ]
    
    Returns:
        批量创建结果
    """
    ctx = request_context.get() or new_context(method="create_linkage_connections")
    
    try:
        # 解析连接列表
        connection_list = json.loads(connections)
        
        if not connection_list:
            return "❌ 连接列表为空"
        
        api_base = get_local_api_base()
        success_count = 0
        failed_count = 0
        results = []
        
        for conn_data in connection_list:
            try:
                response = requests.post(
                    f"{api_base}/api/connections",
                    json={
                        "sourceDeviceId": conn_data.get("sourceDeviceId"),
                        "sourceDeviceName": conn_data.get("sourceDeviceName", ""),
                        "sourceInterfaceId": conn_data.get("sourceInterfaceId"),
                        "sourceInterfaceName": conn_data.get("sourceInterfaceName", ""),
                        "targetDeviceId": conn_data.get("targetDeviceId"),
                        "targetDeviceName": conn_data.get("targetDeviceName", ""),
                        "targetInterfaceId": conn_data.get("targetInterfaceId"),
                        "targetInterfaceName": conn_data.get("targetInterfaceName", ""),
                        "linkageId": linkage_id
                    },
                    timeout=10
                )
                
                if response.status_code == 200:
                    result = response.json()
                    if result.get('success'):
                        success_count += 1
                        data = result.get('data', {})
                        results.append(f"✅ {conn_data.get('sourceDeviceName')} → {conn_data.get('targetDeviceName')} (ID: {data.get('id')})")
                    else:
                        failed_count += 1
                        results.append(f"❌ {conn_data.get('sourceDeviceName')} → {conn_data.get('targetDeviceName')}: {result.get('error')}")
                else:
                    failed_count += 1
                    results.append(f"❌ {conn_data.get('sourceDeviceName')} → {conn_data.get('targetDeviceName')}: HTTP {response.status_code}")
            
            except Exception as e:
                failed_count += 1
                results.append(f"❌ {conn_data.get('sourceDeviceName', '未知')} → {conn_data.get('targetDeviceName', '未知')}: {str(e)}")
        
        # 汇总结果
        summary = [f"【批量创建链路连接 - 链路ID: {linkage_id}】"]
        summary.append(f"成功: {success_count} 条")
        summary.append(f"失败: {failed_count} 条")
        summary.append("")
        summary.extend(results)
        
        return "\n".join(summary)
    
    except json.JSONDecodeError:
        return "❌ connections 参数格式错误，请提供有效的JSON字符串"
    except Exception as e:
        return f"❌ 批量创建异常: {str(e)}"
