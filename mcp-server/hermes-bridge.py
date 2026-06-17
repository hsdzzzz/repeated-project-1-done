"""
Hermes MCP Bridge — 包装 Hermes CLI 为标准 MCP server (使用官方 SDK)
架构：Hermes(MCP client) ←stdio→ hermes-bridge.py(MCP server) → Hermes CLI → 回答

启动方式：
  python hermes-bridge.py
  # 默认监听 stdin/stdout (stdio 模式)
"""

import sys
import os
import subprocess
import anyio
from pathlib import Path

# MCP SDK
from mcp.server import Server
from mcp.server.stdio import stdio_server
from mcp.types import (
    Tool,
    CallToolResult,
    TextContent,
)

# Hermes paths
HERMES_HOME = Path.home() / "AppData" / "Local" / "hermes"
HERMES_CLI = str(HERMES_HOME / "hermes-agent" / "venv" / "Scripts" / "hermes.exe")

SERVER_NAME = "hermes-bridge"
SERVER_VERSION = "1.0.0"


def hermes_ask(message: str, timeout: int = 120) -> str:
    """调用 hermes -z "消息" 并返回回答"""
    try:
        # 清除 Gateway RPC/SESSION 环境变量，避免死锁
        env = {k: v for k, v in os.environ.items()
               if k not in ("HERMES_RPC_SOCKET", "HERMES_SESSION_ID")}
        env["NO_COLOR"] = "1"
        result = subprocess.run(
            [HERMES_CLI, "-z", message],
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=str(Path.home()),
            env=env,
        )
        if result.returncode != 0:
            stderr = result.stderr
            if "Error" in stderr:
                return f"错误: {stderr[:500]}"
            return f"Hermes 返回码 {result.returncode}: {stderr[:200]}"
        return result.stdout.strip()
    except subprocess.TimeoutExpired:
        return "错误: Hermes 超时"
    except FileNotFoundError:
        return "错误: Hermes CLI 未找到"
    except Exception as e:
        return f"错误: {str(e)}"


# 创建 MCP Server 实例
server = Server(
    name=SERVER_NAME,
    version=SERVER_VERSION,
)


@server.list_tools()
async def list_tools():
    """暴露工具列表"""
    return [
        Tool(
            name="hermes_chat",
            description="与 Hermes AI 对话，支持百练赋知识库和所有工具",
            inputSchema={
                "type": "object",
                "properties": {
                    "message": {
                        "type": "string",
                        "description": "用户问题或请求",
                    },
                },
                "required": ["message"],
            },
        ),
        Tool(
            name="hermes_chat_with_context",
            description="与 Hermes AI 对话，传入完整上下文（多轮对话）",
            inputSchema={
                "type": "object",
                "properties": {
                    "messages": {
                        "type": "array",
                        "description": "对话历史 [{role, content}]",
                        "items": {
                            "type": "object",
                            "properties": {
                                "role": {"type": "string"},
                                "content": {"type": "string"},
                            },
                            "required": ["role", "content"],
                        },
                    },
                },
                "required": ["messages"],
            },
        ),
    ]


@server.call_tool()
async def call_tool(name: str, arguments: dict):
    """处理工具调用"""
    if name == "hermes_chat":
        message = arguments.get("message", "")
        reply = hermes_ask(message)
        return CallToolResult(content=[TextContent(type="text", text=reply)])

    elif name == "hermes_chat_with_context":
        messages = arguments.get("messages", [])
        user_msg = ""
        for m in reversed(messages):
            if m.get("role") == "user":
                user_msg = m.get("content", "")
                break
        if not user_msg and messages:
            user_msg = str(messages[-1].get("content", ""))
        reply = hermes_ask(user_msg)
        return CallToolResult(content=[TextContent(type="text", text=reply)])

    else:
        return CallToolResult(
            content=[TextContent(type="text", text=f"未知工具: {name}")],
            isError=True,
        )


async def main():
    """MCP stdio 主入口"""
    sys.stderr.write(f"[hermes-bridge] Starting (Hermes CLI: {HERMES_CLI})\n")
    sys.stderr.flush()

    async with stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            server.create_initialization_options(),
        )


if __name__ == "__main__":
    anyio.run(main)
