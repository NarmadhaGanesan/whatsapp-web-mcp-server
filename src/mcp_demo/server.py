"""A minimal MCP server demonstrating a few useful tools."""

from datetime import datetime, timezone

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("python-mcp-demo")


@mcp.tool()
def echo(text: str) -> str:
    """Return the provided text."""
    return text


@mcp.tool()
def add(a: float, b: float) -> dict[str, float]:
    """Add two numbers and return their sum."""
    return {"sum": a + b}


@mcp.tool()
def get_current_time() -> str:
    """Return the current time in UTC using ISO 8601 format."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def main() -> None:
    """Start the MCP server over stdio."""
    mcp.run()


if __name__ == "__main__":
    main()
