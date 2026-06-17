#!/usr/bin/env python3
"""
百练赋 · 本地知识 Chroma 包装脚本
用法:
  python scripts/chroma_knowledge.py init              # 初始化数据库
  python scripts/chroma_knowledge.py index [--path D:/AI/测试deepagent/projects]  # 索引本地知识
  python scripts/chroma_knowledge.py query "SRT配置"   # 语义检索
  python scripts/chroma_knowledge.py serve             # 启动 HTTP 服务 (localhost:8000)
  python scripts/chroma_knowledge.py stats             # 查看统计
"""

import sys
import os
import json
import argparse
from pathlib import Path

# 添加系统 Python 的包路径
sys.path.insert(0, r"C:\Users\User\AppData\Local\Programs\Python\Python313\Lib\site-packages")

import chromadb
from chromadb.utils import embedding_functions

PROJECT_ROOT = Path(r"D:\AI\测试deepagent\projects")
CHROMA_PATH = PROJECT_ROOT / "chroma_db"
COLLECTION_NAME = "bailianfu_local_knowledge"

# 索引来源定义
INDEX_SOURCES = [
    # bailianfu-standards 下的所有内容
    {
        "path": PROJECT_ROOT / "bailianfu-standards",
        "pattern": "**/*.md",
        "source_type": "standard",
        "境遇": "world",
    },
    {
        "path": PROJECT_ROOT / "docs",
        "pattern": "**/*.md",
        "source_type": "doc",
        "境遇": "world",
    },
    {
        "path": PROJECT_ROOT / "data",
        "pattern": "**/*.json",
        "source_type": "data",
        "境遇": "local",
    },
    {
        "path": PROJECT_ROOT / "assets",
        "pattern": "**/*.md",
        "source_type": "asset",
        "境遇": "world",
    },
]


def get_chroma_client(persist=True):
    """获取 Chroma 客户端"""
    if persist:
        return chromadb.PersistentClient(path=str(CHROMA_PATH))
    return chromadb.Client()


def get_embedding_fn():
    """获取 embedding 函数"""
    return embedding_functions.DefaultEmbeddingFunction()


def init_db():
    """初始化数据库并创建 collection"""
    print(f"[init] Chroma 路径: {CHROMA_PATH}")
    CHROMA_PATH.mkdir(parents=True, exist_ok=True)

    client = get_chroma_client()
    ef = get_embedding_fn()

    try:
        collection = client.get_collection(
            name=COLLECTION_NAME,
            embedding_function=ef
        )
        print(f"[init] Collection 已存在，记录数: {collection.count()}")
    except Exception:
        collection = client.create_collection(
            name=COLLECTION_NAME,
            embedding_function=ef,
            metadata={
                "description": "百练赋本地知识库",
                "境遇_标记": "所有知识按 local(world) 二元框架分类"
            }
        )
        print(f"[init] Collection 创建成功: {COLLECTION_NAME}")

    return client, collection


def extract_text_from_file(filepath: Path) -> str:
    """从文件提取文本"""
    try:
        content = filepath.read_text(encoding="utf-8")
        # 提取标题 (第一个 # 开头或文件名)
        title = filepath.stem
        # 截取前 5000 字符
        return content[:5000]
    except Exception as e:
        return ""


def build_document_id(source_type: str, filepath: Path) -> str:
    """构建文档 ID"""
    rel = filepath.relative_to(PROJECT_ROOT)
    safe_id = str(rel).replace("\\", "/").replace("/", "_").replace(" ", "_")
    return f"{source_type}_{safe_id}"


def index_directory(source_cfg: dict, collection) -> int:
    """索引一个目录，返回索引数量"""
    base_path = source_cfg["path"]
    pattern = source_cfg["pattern"]
    source_type = source_cfg["source_type"]
    境遇 = source_cfg.get("境遇", "world")

    if not base_path.exists():
        print(f"[index] 跳过 (不存在): {base_path}")
        return 0

    files = list(base_path.glob(pattern))
    if not files:
        print(f"[index] 目录为空: {base_path}")
        return 0

    print(f"[index] 正在索引 [{source_type}] {base_path} ({len(files)} 个文件) ...")

    ids, documents, metadatas = [], [], []

    for f in files:
        content = extract_text_from_file(f)
        if not content.strip():
            continue

        rel = f.relative_to(PROJECT_ROOT)
        doc_id = build_document_id(source_type, f)

        ids.append(doc_id)
        documents.append(content)
        metadatas.append({
            "title": f.stem,
            "source_type": source_type,
            "file_path": str(rel),
            "境遇":境遇,
            "category": source_type,
        })

    if ids:
        try:
            collection.add(ids=ids, documents=documents, metadatas=metadatas)
            print(f"[index]   ✓ 索引了 {len(ids)} 条文档")
        except Exception as e:
            # 可能是已存在，用 upsert
            try:
                collection.upsert(ids=ids, documents=documents, metadatas=metadatas)
                print(f"[index]   ✓ upsert {len(ids)} 条文档")
            except Exception as e2:
                print(f"[index]   ✗ 错误: {e2}")

    return len(ids)


def index_all():
    """索引所有本地知识"""
    client, collection = init_db()
    total = 0
    for cfg in INDEX_SOURCES:
        total += index_directory(cfg, collection)
    print(f"\n[index] 完成，总索引: {total} 条")
    print(f"[index] Collection 记录总数: {collection.count()}")


def query_knowledge(query_text: str, n: int = 5):
    """语义检索"""
    client, collection = init_db()

    results = collection.query(
        query_texts=[query_text],
        n_results=n,
        include=["documents", "metadatas", "distances"]
    )

    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    dists = results.get("distances", [[]])[0]
    ids = results.get("ids", [[]])[0]

    if not docs:
        print("[query] 无结果")
        return

    print(f"\n[query] 检索: {query_text}")
    print(f"[query] 结果 (top {len(docs)}):\n")

    for i, (doc, meta, dist, doc_id) in enumerate(zip(docs, metas, dists, ids)):
        score = 1 - dist
        境遇 = meta.get("境遇", "?")
        title = meta.get("title", doc_id)
        path = meta.get("file_path", "")
        content_preview = doc[:150].replace("\n", " ")

        print(f"--- 结果 {i+1} [{境遇}] {title} (相似度: {score:.3f}) ---")
        print(f"路径: {path}")
        print(f"摘要: {content_preview}...")
        print()


def show_stats():
    """显示统计"""
    client, collection = init_db()
    total = collection.count()
    print(f"[stats] Collection: {COLLECTION_NAME}")
    print(f"[stats] 总文档数: {total}")

    # 按境遇分组
    try:
        where = {"境遇": "local"}
        local_count = len(collection.get(where=where).get("ids", []))
        print(f"[stats] 本地境遇 (local): {local_count}")
        where = {"境遇": "world"}
        world_count = len(collection.get(where=where).get("ids", []))
        print(f"[stats] 世界境遇 (world): {world_count}")
    except Exception:
        print("[stats] 无法细分统计 (Chroma 版本限制)")


def serve():
    """启动 Chroma HTTP 服务"""
    print(f"[serve] 启动 Chroma HTTP 服务 ...")
    print(f"[serve] 地址: http://localhost:8000")
    print(f"[serve] 数据目录: {CHROMA_PATH}")
    print("[serve] 按 Ctrl+C 停止\n")

    # 用 uvicorn 直接启动 chroma 的 API
    import uvicorn
    from chromadb.app import app

    uvicorn.run(app, host="0.0.0.0", port=8000, CorsAllowOrigins=["*"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="百练赋 Chroma 知识库管理")
    sub = parser.add_subparsers(dest="cmd")

    sub.add_parser("init", help="初始化数据库")
    sub.add_parser("index", help="索引所有本地知识")
    sub.add_parser("stats", help="查看统计")
    sub.add_parser("serve", help="启动 HTTP 服务")
    sub.add_parser("reset", help="重置数据库")

    p_query = sub.add_parser("query", help="语义检索")
    p_query.add_argument("text", help="检索文本")
    p_query.add_argument("-n", "--limit", type=int, default=5, help="返回数量")

    args = parser.parse_args()

    if args.cmd == "init":
        init_db()
    elif args.cmd == "index":
        index_all()
    elif args.cmd == "query":
        query_knowledge(args.text, args.limit)
    elif args.cmd == "stats":
        show_stats()
    elif args.cmd == "serve":
        serve()
    elif args.cmd == "reset":
        import shutil
        if CHROMA_PATH.exists():
            shutil.rmtree(CHROMA_PATH)
            print(f"[reset] 已删除: {CHROMA_PATH}")
        print("[reset] 请重新 init")
    else:
        parser.print_help()
