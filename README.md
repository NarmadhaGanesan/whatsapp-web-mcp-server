# WhatsApp Web MCP Server

A small [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) project with Python and TypeScript servers that communicate over **stdio**. Both implementations include basic example tools; the TypeScript server also adds WhatsApp Web tools.

## Included tools

| Tool | Inputs | Result |
| --- | --- | --- |
| `echo` | `text`: string | Returns the same text. |
| `add` | `a`, `b`: numbers | Returns their sum. |
| `get_current_time` | None | Returns the current UTC time as an ISO 8601 timestamp. |

Both servers expose the same basic tool names and behavior. The `add` tool provides a structured `{ "sum": number }` result.

## Requirements

- Python implementation: Python 3.10 or newer.
- TypeScript implementation: Node.js 22 or newer and npm. The WhatsApp tools also require Chromium, installed with Playwright as shown below.

## Run the Python server

From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
python -m pip install -e .
python -m mcp_demo.server
```

The server communicates over stdio. Start it through your MCP client configuration rather than typing commands into its running terminal.

## Run the TypeScript server

From the repository root:

```bash
npm ci
npm run build
npm start
```

For development, `npm run dev` starts the TypeScript source directly on supported Node.js versions.

## Connect an MCP client

Add **one** of the following server entries to your MCP client's configuration, replacing the paths with the absolute path to this repository. Do not configure both entries unless you want both servers available.

Python:

```json
{
  "mcpServers": {
    "python-mcp-demo": {
      "command": "/absolute/path/to/whatsapp-web-mcp-server/.venv/bin/python",
      "args": ["-m", "mcp_demo.server"],
      "cwd": "/absolute/path/to/whatsapp-web-mcp-server"
    }
  }
}
```

On Windows, use `.venv\\Scripts\\python.exe` as the Python command.

## WhatsApp Web tools (TypeScript server)

The TypeScript server adds tools to check WhatsApp Web link status, list chats,
read recent messages, and send a message to an exact existing chat title. A
message is sent only when `whatsapp_send_message` is explicitly called. Chat
contents are exposed to the MCP client, so connect only clients you trust.

Install the TypeScript dependencies and Chromium, then build the server:

```bash
npm ci
npx playwright install chromium
npm run build
npm start
```

Configure the TypeScript server in your MCP client:

```json
{
  "mcpServers": {
    "typescript-mcp-demo": {
      "command": "node",
      "args": ["/absolute/path/to/whatsapp-web-mcp-server/dist/index.js"],
      "cwd": "/absolute/path/to/whatsapp-web-mcp-server"
    }
  }
}
```

Call `whatsapp_status` and scan the returned QR image using WhatsApp >
Linked devices. The linked session is stored in `~/.mcp-whatsapp-profile`.
Set `WHATSAPP_PROFILE_DIR` to use another directory. The profile contains
authentication data and should be kept private. The browser runs headlessly by
default; set `WHATSAPP_HEADLESS=false` in a graphical environment to show it.

## Try the tools

Ask your MCP client to call:

- `echo` with `text` set to `"Hello from MCP"`; it returns `Hello from MCP`.
- `add` with `a` set to `2` and `b` set to `3`; it returns `{ "sum": 5 }` (and the text result `5`).
- `get_current_time` with no arguments; it returns a UTC timestamp such as `2026-12-04T12:34:56.789012Z`.

## Development and tests

Run both test suites:

```bash
npm ci
npm test

python -m venv .venv
source .venv/bin/activate
python -m pip install -e .
python -m unittest discover -s tests
```

GitHub Actions runs the Node.js and Python test suites on pushes and pull requests.

The Python test command requires an editable install (see [Run the Python server](#run-the-python-server)) so that `mcp_demo` is importable.

## Project layout

```text
src/index.ts              TypeScript MCP server
src/whatsapp.ts           WhatsApp Web integration for TypeScript
src/index.test.ts         TypeScript unit tests
src/mcp_demo/server.py    Python MCP server
tests/test_tools.py       Python unit tests
.github/workflows/ci.yml  CI workflow
```

## License

Licensed under the ISC License. See [LICENSE](LICENSE).
