# Python MCP Tool Demo

A small [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server written in Python. It communicates with MCP clients over stdio and provides a few tools you can call to see MCP working end to end.

## Tools

- `echo`: Returns the text you provide.
- `add`: Adds two numbers and returns the structured sum.
- `get_current_time`: Returns the current UTC time in ISO 8601 format.

## Run locally

Requires Python 3.10 or newer.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\\Scripts\\activate
python -m pip install -e .
python -m mcp_demo.server
```

The server uses stdio for MCP messages. Leave its terminal running while an MCP client connects; do not type ordinary commands into that terminal.

## Connect an MCP client

Add this to your MCP client's configuration, replacing the path with the absolute path to this repository and adjusting the Python executable if needed:

```json
{
  "mcpServers": {
    "python-mcp-demo": {
      "command": "/absolute/path/to/mcp/.venv/bin/python",
      "args": ["-m", "mcp_demo.server"],
      "cwd": "/absolute/path/to/mcp"
    }
  }
}
```

On Windows, use `.venv\\Scripts\\python.exe` for `command`.

## WhatsApp Web tools (TypeScript server)

The TypeScript MCP server includes tools to check the WhatsApp Web link status,
list chats, read recent messages, and send a message to an exact existing chat
title. Sending occurs only when `whatsapp_send_message` is explicitly called.
Chat contents are exposed to the MCP client, so connect only clients you trust.

Install the TypeScript dependencies and Chromium:

```bash
npm ci
npx playwright install chromium
npm start
```

Configure the TypeScript server in an MCP client:

```json
{
  "mcpServers": {
    "whatsapp-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/mcp/dist/index.js"],
      "cwd": "/absolute/path/to/mcp"
    }
  }
}
```

Call `whatsapp_status` and scan its QR image using WhatsApp > Linked devices.
The linked session is stored in `~/.mcp-whatsapp-profile`; set
`WHATSAPP_PROFILE_DIR` to use another directory. This profile contains
authentication data and should be kept private. The browser runs headlessly by
default; set `WHATSAPP_HEADLESS=false` when running in a graphical environment
if you need to see the browser window.

## Try it

Ask your MCP client to call `echo` with `text` set to `Hello from MCP`, then call `add` with `a` set to `2` and `b` set to `3`.

Expected results:

- `echo` returns `Hello from MCP`.
- `add` returns structured content `{ "sum": 5 }` and text `5`.
- `get_current_time` returns a UTC timestamp, for example `2026-12-04T12:34:56.789012Z`.

## Tests

Run the Python test suite:

```bash
python -m unittest discover -s tests
```

Run the retained TypeScript implementation:

```bash
npm ci
npm test
npm start
```

## License

Licensed under the ISC License. See [LICENSE](LICENSE).
