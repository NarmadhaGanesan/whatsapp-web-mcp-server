import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

export function echo(text: string): string {
  return text;
}

export function add(a: number, b: number): { sum: number } {
  return { sum: a + b };
}

export function getCurrentTime(): string {
  return new Date().toISOString();
}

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
      content: [{ type: "text", text: echo(text) }],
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
      const { sum } = add(a, b);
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
      content: [{ type: "text", text: getCurrentTime() }],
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

const entryPoint = process.argv[1];
if (entryPoint && import.meta.url === pathToFileURL(resolve(entryPoint)).href) {
  await main();
}
