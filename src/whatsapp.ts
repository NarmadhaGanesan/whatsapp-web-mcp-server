import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";

export type WhatsAppStatus = {
  connected: boolean;
  qrImage?: Buffer;
};

type ChatRow = {
  title: string;
};

export function findExactChatIndex(chatTitles: string[], chatTitle: string): number {
  const matches = chatTitles.flatMap((title, index) =>
    title === chatTitle ? [index] : [],
  );
  if (matches.length === 0) {
    throw new Error(`No WhatsApp chat exactly matches "${chatTitle}".`);
  }
  if (matches.length > 1) {
    throw new Error(`More than one WhatsApp chat is named "${chatTitle}".`);
  }
  return matches[0]!;
}

export class WhatsAppWebClient {
  private context: BrowserContext | undefined;
  private page: Page | undefined;
  private queue: Promise<void> = Promise.resolve();

  private async getPage(): Promise<Page> {
    if (!this.context) {
      const profileDir =
        process.env.WHATSAPP_PROFILE_DIR ??
        join(homedir(), ".mcp-whatsapp-profile");
      this.context = await chromium.launchPersistentContext(profileDir, {
        headless: process.env.WHATSAPP_HEADLESS !== "false",
        viewport: { width: 1280, height: 900 },
      });
      this.page = this.context.pages()[0] ?? (await this.context.newPage());
      try {
        await this.page.goto("https://web.whatsapp.com/", {
          waitUntil: "domcontentloaded",
        });
      } catch (error) {
        await this.context.close();
        this.context = undefined;
        this.page = undefined;
        throw new Error("Could not load WhatsApp Web.", { cause: error });
      }
    }

    return this.page!;
  }

  private async run<T>(operation: (page: Page) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => operation(await this.getPage()));
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async status(): Promise<WhatsAppStatus> {
    return this.run(async (page) => {
      await page.waitForTimeout(1_500);
      if (await page.locator("#pane-side").isVisible()) {
        return { connected: true };
      }

      return {
        connected: false,
        qrImage: await page.screenshot({ type: "png" }),
      };
    });
  }

  async listChats(limit: number): Promise<string[]> {
    return this.run(async (page) => {
      await this.requireConnection(page);
      const rows = await this.getChatRows(page);
      return rows
        .map((row) => row.title)
        .filter((title) => title.length > 0)
        .slice(0, limit);
    });
  }

  async readMessages(chatTitle: string, limit: number) {
    return this.run(async (page) => {
      await this.openChat(page, chatTitle);
      const messages = await page.locator("#main [data-pre-plain-text]").evaluateAll(
        (elements) =>
          elements.map((element) => ({
            metadata: element.getAttribute("data-pre-plain-text") ?? "",
            text: element.textContent?.trim() ?? "",
          })),
      );
      return messages.filter((message) => message.text.length > 0).slice(-limit);
    });
  }

  async sendMessage(chatTitle: string, message: string): Promise<void> {
    return this.run(async (page) => {
      await this.openChat(page, chatTitle);
      const composer = page.locator(
        '#main [contenteditable="true"][role="textbox"]',
      );
      await composer.waitFor({ state: "visible", timeout: 10_000 });
      await composer.fill(message);
      await composer.press("Enter");
    });
  }

  async close(): Promise<void> {
    await this.queue;
    await this.context?.close();
    this.context = undefined;
    this.page = undefined;
  }

  private async requireConnection(page: Page): Promise<void> {
    if (!(await page.locator("#pane-side").isVisible())) {
      throw new Error(
        "WhatsApp Web is not linked. Call whatsapp_status and scan its QR code first.",
      );
    }
  }

  private async getChatRows(page: Page): Promise<ChatRow[]> {
    return page.locator("#pane-side [role='listitem']").evaluateAll((elements) =>
      elements.map((element) => {
        const title = element.querySelector("[title]")?.getAttribute("title");
        const firstLine = (element.textContent ?? "")
          .split("\n")
          .map((line) => line.trim())
          .find(Boolean);
        return { title: title?.trim() || firstLine || "" };
      }),
    );
  }

  private async openChat(page: Page, chatTitle: string): Promise<void> {
    await this.requireConnection(page);
    const rows = await this.getChatRows(page);
    const index = findExactChatIndex(
      rows.map((row) => row.title),
      chatTitle,
    );
    await page.locator("#pane-side [role='listitem']").nth(index).click();
    await page.locator("#main").waitFor({ state: "visible", timeout: 10_000 });
  }
}
