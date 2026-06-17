"""
百练赋飞书知识库 → Graphify graph.json 提取脚本
使用 MiniMax API 语义提取，生成符合 graphify 格式的 NetworkX JSON
"""
import json
import re
import os
import urllib.request
import urllib.error

# ── 配置 ──────────────────────────────────────────────────────────────────────
CORPUS_DIR = r"D:\AI\测试deepagent\projects\graphify-corpus\feishu-knowledge"
OUTPUT_GRAPH = os.path.join(CORPUS_DIR, "graphify-out", "graph.json")

# MiniMax API (从 temp 文件读取，避免环境变量过滤)
_key_file = os.path.expanduser("~/.graphify_api_key")
if os.path.exists(_key_file):
    with open(_key_file) as _f:
        API_KEY = _f.read().strip()
else:
    API_KEY = os.environ.get("GRAPHIFY_API_KEY", "")

BASE_URL = "https://api.minimax.chat/v1"
MODEL = "MiniMax-M2.5-highspeed"

# ── 加载语料 ──────────────────────────────────────────────────────────────────
def load_corpus(corpus_dir: str) -> list[dict]:
    files = sorted([f for f in os.listdir(corpus_dir) if f.endswith(".md")])
    docs = []
    for fname in files:
        fpath = os.path.join(corpus_dir, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()
        # 解析 YAML frontmatter (如果存在)
        title_match = re.match(r"#\s+(.+)", content)
        title = title_match.group(1).strip() if title_match else fname
        docs.append({"file": fname, "title": title, "content": content})
    return docs

# ── 调用 MiniMax ───────────────────────────────────────────────────────────────
def extract_graph(documents: list[dict]) -> dict:
    # 构造 prompt
    docs_text = "\n\n".join(
        f"=== {d['title']} ===\n{d['content']}"
        for d in documents
    )

    prompt = f"""你是一个知识图谱构建专家。请从以下文档中提取实体和关系，返回标准 JSON：

要求：
1. 节点 (nodes)：实体，每个节点包含：
   - id: 小写英文下划线标识，如 "sony_fx3"
   - label: 中文名称，如 "索尼FX3"
   - type: 设备|协议|框架|标准|概念|接口之一
   - domain: 从文档"领域"字段提取，如 "影视"、"网络"
   - source_file: 来源文件名
   - attrs: dict，其他属性（如规格、参数）

2. 边 (links)：关系，每条边包含：
   - source: 源节点 id
   - target: 目标节点 id
   - relation: 中文关系描述，如 "输出到"、"基于"、"兼容"

返回格式（只返回 JSON，不要解释）：
{{
  "nodes": [
    {{"id": "...", "label": "...", "type": "...", "domain": "...", "source_file": "...", "attrs": {{}}}}
  ],
  "links": [
    {{"source": "...", "target": "...", "relation": "..."}}
  ]
}}

文档内容：
{docs_text}
"""

    payload = json.dumps({
        "model": MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 8000,
        "temperature": 0.1
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{BASE_URL}/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json"
        },
        method="POST"
    )

    print("  [调用 MiniMax API...]")
    with urllib.request.urlopen(req, timeout=120) as resp:
        result = json.loads(resp.read())
        content = result["choices"][0]["message"]["content"]
        usage = result.get("usage", {})
        print(f"  [tokens: prompt={usage.get('prompt_tokens',0)}, completion={usage.get('completion_tokens',0)}]")

    # 提取 JSON（可能在 markdown 代码块中）
    content = content.strip()
    # 去掉可能的 ```json ... ``` 包裹
    json_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", content, re.DOTALL)
    if json_match:
        content = json_match.group(1)
    else:
        # 尝试直接找 { ... }
        brace_start = content.find("{")
        brace_end = content.rfind("}")
        if brace_start != -1 and brace_end != -1:
            content = content[brace_start:brace_end+1]

    parsed = json.loads(content)
    return parsed

# ── 构建 graphify 格式 ───────────────────────────────────────────────────────
def build_graphify_json(extracted: dict, corpus_docs: list[dict]) -> dict:
    nodes = []
    for n in extracted.get("nodes", []):
        node = {
            "id": n["id"],
            "label": n["label"],
            "file_type": n.get("type", "concept"),
            "source_file": n.get("source_file", ""),
            "domain": n.get("domain", ""),
            "community": 0,
            "norm_label": n["id"],
            "attrs": n.get("attrs", {})
        }
        nodes.append(node)

    links = []
    for e in extracted.get("links", []):
        links.append({
            "source": e["source"],
            "target": e["target"],
            "relation": e.get("relation", ""),
            "weight": 1
        })

    graph = {
        "directed": False,
        "multigraph": False,
        "graph": {"name": "百练赋飞书知识库图谱", "source": "MiniMax-M2.5-highspeed"},
        "nodes": nodes,
        "links": links,
        "hyperedges": [],
        "input_tokens": 0,
        "output_tokens": 0
    }
    return graph

# ── 主流程 ────────────────────────────────────────────────────────────────────
def main():
    if not API_KEY:
        print("错误: 未设置 GRAPHIFY_API_KEY 环境变量")
        print("请先: export GRAPHIFY_API_KEY='你的API密钥'")
        return

    print("=== 百练赋知识图谱构建 ===")
    docs = load_corpus(CORPUS_DIR)
    print(f"加载语料: {len(docs)} 个文档")
    for d in docs:
        print(f"  - {d['file']}: {d['title']}")

    print("\n提取语义关系...")
    extracted = extract_graph(docs)

    print(f"提取结果: {len(extracted.get('nodes', []))} 节点, {len(extracted.get('links', []))} 边")
    for n in extracted.get("nodes", []):
        print(f"  节点: {n['id']} ({n['label']})")
    for l in extracted.get("links", []):
        print(f"  边: {l['source']} → {l['target']} [{l.get('relation','')}]")

    graph = build_graphify_json(extracted, docs)

    # 确保输出目录存在
    os.makedirs(os.path.dirname(OUTPUT_GRAPH), exist_ok=True)
    with open(OUTPUT_GRAPH, "w", encoding="utf-8") as f:
        json.dump(graph, f, ensure_ascii=False, indent=2)

    print(f"\n输出: {OUTPUT_GRAPH}")
    print(f"图谱: {len(graph['nodes'])} 节点 / {len(graph['links'])} 边")

if __name__ == "__main__":
    main()
