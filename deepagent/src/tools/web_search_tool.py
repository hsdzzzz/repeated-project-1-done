from langchain.tools import tool
from coze_coding_utils.log.write_log import request_context
from coze_coding_utils.runtime_ctx.context import new_context
from coze_coding_dev_sdk import SearchClient


@tool
def search_web(query: str, count: int = 5) -> str:
    """
    搜索网络上的实时信息，获取最新的技术文档、行业动态、解决方案等。
    
    Args:
        query: 搜索关键词或问题描述
        count: 返回结果数量，默认5条
    
    Returns:
        搜索结果的摘要和详细信息
    """
    ctx = request_context.get() or new_context(method="search_web")
    
    try:
        client = SearchClient(ctx=ctx)
        response = client.web_search_with_summary(query=query, count=count)
        
        if not response.web_items:
            return f"未找到与 '{query}' 相关的搜索结果"
        
        result_parts = []
        
        # 添加AI摘要
        if response.summary:
            result_parts.append(f"【AI摘要】\n{response.summary}\n")
        
        # 添加搜索结果
        result_parts.append(f"【搜索结果 - 共{len(response.web_items)}条】")
        for idx, item in enumerate(response.web_items, 1):
            result_parts.append(f"\n{idx}. {item.title}")
            result_parts.append(f"   来源: {item.site_name}")
            result_parts.append(f"   链接: {item.url}")
            result_parts.append(f"   摘要: {item.snippet[:200]}..." if len(item.snippet) > 200 else f"   摘要: {item.snippet}")
        
        return "\n".join(result_parts)
    
    except Exception as e:
        return f"搜索失败: {str(e)}"


@tool
def search_recent_info(topic: str, days: int = 7) -> str:
    """
    搜索指定时间范围内的最新信息，用于获取技术更新、版本发布、行业新闻等。
    
    Args:
        topic: 搜索主题
        days: 时间范围（天数），默认7天
    
    Returns:
        最近的搜索结果
    """
    ctx = request_context.get() or new_context(method="search_recent_info")
    
    try:
        client = SearchClient(ctx=ctx)
        
        # 将天数转换为时间范围格式
        time_range_map = {
            1: "1d",
            7: "1w",
            30: "1m"
        }
        time_range = time_range_map.get(days, f"{days}d")
        
        response = client.search(
            query=topic,
            search_type="web",
            count=10,
            time_range=time_range,
            need_summary=True
        )
        
        if not response.web_items:
            return f"过去{days}天内未找到与 '{topic}' 相关的最新信息"
        
        result_parts = [f"【过去{days}天的最新信息 - {topic}】\n"]
        
        if response.summary:
            result_parts.append(f"AI摘要: {response.summary}\n")
        
        for idx, item in enumerate(response.web_items, 1):
            result_parts.append(f"{idx}. {item.title}")
            result_parts.append(f"   发布时间: {item.publish_time or '未知'}")
            result_parts.append(f"   来源: {item.site_name}")
            result_parts.append(f"   链接: {item.url}\n")
        
        return "\n".join(result_parts)
    
    except Exception as e:
        return f"搜索最新信息失败: {str(e)}"
