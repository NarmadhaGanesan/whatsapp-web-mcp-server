import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "mcp-tool-server",
    version: "1.0.0",
  });

  server.registerTool(
    "echo",
    {
      title: "Echo",
      description: "Returns the provided text.",
      inputSchema: z.object({
        text: z.string().describe("Text to return"),
      }),
    },
    async ({ text }) => ({
      content: [{ type: "text", text }],
    }),
  );

  server.registerTool(
    "add",
    {
      title: "Add numbers",
      description: "Adds two numbers.",
      inputSchema: z.object({
        a: z.number().describe("First number"),
        b: z.number().describe("Second number"),
      }),
      outputSchema: z.object({
        sum: z.number(),
      }),
    },
    async ({ a, b }) => {
      const sum = a + b;
      return {
        structuredContent: { sum },
        content: [{ type: "text", text: String(sum) }],
      };
    },
  );

  server.registerTool(
    "get_current_time",
    {
      title: "Current UTC time",
      description: "Returns the current time in UTC.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [{ type: "text", text: new Date().toISOString() }],
    }),
  );

  return server;
}

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  const close = async () => {
    await server.close();
  };

  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}

await main();
