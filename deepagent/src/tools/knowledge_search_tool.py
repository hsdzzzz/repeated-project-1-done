from langchain.tools import tool
from coze_coding_utils.log.write_log import request_context
from coze_coding_utils.runtime_ctx.context import new_context
from coze_coding_dev_sdk import KnowledgeClient, Config
import requests
import os


# 支持的领域列表
SUPPORTED_DOMAINS = [
    '传播',
    '戏剧',
    '设备',
    '音视频',
    '灯光',
    '音响',
    '视频',
    '舞台',
    '演出',
    '技术',
    '运维',
    '安全',
    '其他'
]


def get_local_api_base() -> str:
    """获取本地API基础URL"""
    port = os.getenv('DEPLOY_RUN_PORT', '5000')
    return f"http://localhost:{port}"


@tool
def search_knowledge(query: str, domain: str = None, top_k: int = 5) -> str:
    """
    在知识库中检索专业知识，支持按领域筛选。
    
    Args:
        query: 查询问题或关键词
        domain: 领域筛选（可选），支持：传播、戏剧、设备、音视频、灯光、音响、视频、舞台、演出、技术、运维、安全、其他
        top_k: 返回结果数量，默认5条
    
    Returns:
        知识库检索结果
    """
    ctx = request_context.get() or new_context(method="search_knowledge")
    
    # 验证领域
    if domain and domain not in SUPPORTED_DOMAINS:
        return f"不支持的领域 '{domain}'。支持的领域: {', '.join(SUPPORTED_DOMAINS)}"
    
    try:
        # 优先尝试本地API（领域搜索）
        api_base = get_local_api_base()
        
        try:
            response = requests.post(
                f"{api_base}/api/knowledge/domain-search",
                json={
                    "query": query,
                    "domain": domain,
                    "limit": top_k,
                    "includePending": False
                },
                timeout=10
            )
            
            if response.status_code == 200:
                result = response.json()
                if result.get('success') and result.get('results'):
                    items = result['results']
                    result_parts = [f"【知识库检索结果 - 领域: {result.get('domain', 'all')} - 共{len(items)}条】\n"]
                    
                    for idx, item in enumerate(items, 1):
                        item_type = item.get('type', 'knowledge')
                        title = item.get('title', '')
                        content = item.get('content', '')
                        category = item.get('category', '')
                        
                        result_parts.append(f"{idx}. 【{item_type}】 {title}")
                        if category:
                            result_parts.append(f"   分类: {category}")
                        result_parts.append(f"   内容: {content[:400]}..." if len(content) > 400 else f"   内容: {content}")
                        result_parts.append("")
                    
                    return "\n".join(result_parts)
        
        except requests.exceptions.RequestException:
            # 本地API不可用时，回退到Coze知识库
            pass
        
        # 回退到Coze知识库
        config = Config()
        client = KnowledgeClient(config=config, ctx=ctx)
        
        # 如果指定了领域，在查询中加入领域关键词
        search_query = query
        if domain:
            search_query = f"{domain} {query}"
        
        # 搜索知识库
        response = client.search(
            query=search_query,
            top_k=top_k,
            min_score=0.3
        )
        
        if response.code != 0:
            return f"知识库搜索失败: {response.msg}"
        
        if not response.chunks:
            domain_msg = f" (领域: {domain})" if domain else ""
            return f"知识库中未找到与 '{query}' 相关的内容{domain_msg}"
        
        result_parts = [f"【知识库检索结果 - 共{len(response.chunks)}条】\n"]
        
        for idx, chunk in enumerate(response.chunks, 1):
            result_parts.append(f"{idx}. 相关度: {chunk.score:.2f}")
            result_parts.append(f"   内容: {chunk.content[:500]}..." if len(chunk.content) > 500 else f"   内容: {chunk.content}")
            result_parts.append(f"   文档ID: {chunk.doc_id}\n")
        
        return "\n".join(result_parts)
    
    except Exception as e:
        return f"知识库检索异常: {str(e)}"


@tool
def search_knowledge_by_domain(domain: str, query: str = None, top_k: int = 5) -> str:
    """
    按领域专门检索知识库，更精准地获取特定领域的知识。
    
    Args:
        domain: 领域，必须是：传播、戏剧、设备、音视频、灯光、音响、视频、舞台、演出、技术、运维、安全、其他
        query: 查询关键词（可选），不提供则返回该领域的最新知识
        top_k: 返回结果数量，默认5条
    
    Returns:
        领域知识库检索结果
    """
    return search_knowledge(query=query or "", domain=domain, top_k=top_k)


@tool
def get_supported_domains() -> str:
    """
    获取知识库支持的所有领域列表。
    
    Returns:
        支持的领域列表
    """
    try:
        # 尝试从本地API获取
        api_base = get_local_api_base()
        response = requests.get(f"{api_base}/api/knowledge/domain-search", timeout=5)
        if response.status_code == 200:
            result = response.json()
            if result.get('success'):
                domains = result.get('domains', SUPPORTED_DOMAINS)
                return f"【知识库支持的领域】\n\n" + "\n".join([f"- {d}" for d in domains])
    except:
        pass
    
    # 回退到硬编码列表
    return f"【知识库支持的领域】\n\n" + "\n".join([f"- {d}" for d in SUPPORTED_DOMAINS])


@tool
def add_document_to_knowledge(content: str) -> str:
    """
    将文档内容添加到知识库中，用于积累专业知识、技术文档、经验总结等。
    
    Args:
        content: 要添加的文档内容
    
    Returns:
        添加结果
    """
    ctx = request_context.get() or new_context(method="add_document_to_knowledge")
    
    try:
        from coze_coding_dev_sdk import KnowledgeDocument, DataSourceType
        
        config = Config()
        client = KnowledgeClient(config=config, ctx=ctx)
        
        document = KnowledgeDocument(
            source=DataSourceType.TEXT,
            raw_data=content
        )
        
        response = client.add_documents(
            documents=[document],
            table_name="audio_video_knowledge"
        )
        
        if response.code == 0:
            return f"成功添加文档到知识库，文档ID: {response.doc_ids[0] if response.doc_ids else '未知'}"
        else:
            return f"添加文档失败: {response.msg}"
    
    except Exception as e:
        return f"添加文档异常: {str(e)}"
