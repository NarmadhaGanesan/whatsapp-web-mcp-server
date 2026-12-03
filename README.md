# MCP Tool Integration

A small TypeScript Model Context Protocol (MCP) server with stdio transport.

## Tools

- `echo`: Returns the provided text.
- `add`: Adds two numbers.
- `get_current_time`: Returns the current UTC time.

## Run

```bash
npm install
npm run build
npm start
```

The server communicates over stdin/stdout using the MCP protocol.

## MCP client configuration

```json
{
  "mcpServers": {
    "mcp": {
      "command": "node",
      "args": ["/absolute/path/to/mcp/dist/index.js"]
    }
  }
}
```