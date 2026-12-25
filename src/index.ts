import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { WhatsAppWebClient } from "./whatsapp.js";

const whatsapp = new WhatsAppWebClient();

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
    name: "whatsapp-web-mcp-server",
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

  server.registerTool(
    "whatsapp_status",
    {
      title: "WhatsApp Web status",
      description:
        "Check whether WhatsApp Web is linked. If it is not, returns a QR image to scan with WhatsApp > Linked devices.",
      inputSchema: z.object({}),
    },
    async () => {
      const status = await whatsapp.status();
      if (status.connected) {
        return { content: [{ type: "text", text: "WhatsApp Web is linked." }] };
      }
      return {
        content: [
          {
            type: "text",
            text: "WhatsApp Web is not linked. Scan this QR code from WhatsApp > Linked devices.",
          },
          ...(status.qrImage
            ? [
                {
                  type: "image" as const,
                  data: status.qrImage.toString("base64"),
                  mimeType: "image/png" as const,
                },
              ]
            : []),
        ],
      };
    },
  );

  server.registerTool(
    "whatsapp_list_chats",
    {
      title: "List WhatsApp chats",
      description: "List chat titles visible in the linked WhatsApp Web account.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).default(30),
      }),
    },
    async ({ limit }) => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(await whatsapp.listChats(limit), null, 2),
        },
      ],
    }),
  );

  server.registerTool(
    "whatsapp_read_messages",
    {
      title: "Read WhatsApp messages",
      description:
        "Read recent messages in one existing chat selected by its exact title.",
      inputSchema: z.object({
        chat_title: z.string().trim().min(1),
        limit: z.number().int().min(1).max(100).default(20),
      }),
    },
    async ({ chat_title, limit }) => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            await whatsapp.readMessages(chat_title, limit),
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.registerTool(
    "whatsapp_send_message",
    {
      title: "Send WhatsApp message",
      description:
        "Send a message only when explicitly called, to exactly one existing chat title.",
      inputSchema: z.object({
        chat_title: z.string().trim().min(1),
        message: z.string().trim().min(1).max(4096),
      }),
    },
    async ({ chat_title, message }) => {
      await whatsapp.sendMessage(chat_title, message);
      return {
        content: [
          {
            type: "text",
            text: `Message sent to "${chat_title}".`,
          },
        ],
      };
    },
  );

  return server;
}

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  const close = async () => {
    await Promise.all([server.close(), whatsapp.close()]);
  };

  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}

const entryPoint = process.argv[1];
if (entryPoint && import.meta.url === pathToFileURL(resolve(entryPoint)).href) {
  await main();
}
