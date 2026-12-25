import { homedir } from "node:os";
import { join } from "node:path";
import {
  chromium,
  errors,
  type BrowserContext,
  type Page,
} from "playwright";

const CONNECTION_TIMEOUT_MS = 30_000;

export type WhatsAppStatus = {
  connected: boolean;
  qrImage?: Buffer;
};

type ChatRow = {
  title: string;
  position: number;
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
    try {
      await page
        .locator("#pane-side")
        .waitFor({ state: "visible", timeout: CONNECTION_TIMEOUT_MS });
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
      throw new Error(
        "WhatsApp Web is not linked. Call whatsapp_status and scan its QR code first.",
        { cause: error },
      );
    }
  }

  private async getChatRows(page: Page): Promise<ChatRow[]> {
    return page.locator("#pane-side").evaluate(async (pane) => {
      const candidates = [
        pane,
        ...Array.from(pane.querySelectorAll<HTMLElement>("*")),
      ].filter((element) => element.scrollHeight > element.clientHeight + 1);
      const scroller = candidates.reduce(
        (largest, element) =>
          element.scrollHeight > largest.scrollHeight ? element : largest,
        pane as HTMLElement,
      );
      const initialScrollTop = scroller.scrollTop;
      const collected = new Map<number, ChatRow>();
      const readRows = () => {
        const scrollerTop = scroller.getBoundingClientRect().top;
        for (const element of pane.querySelectorAll<HTMLElement>(
          "[role='listitem']",
        )) {
          const title = element.querySelector("[title]")?.getAttribute("title");
          const firstLine = (element.textContent ?? "")
            .split("\n")
            .map((line) => line.trim())
            .find(Boolean);
          const rowTitle = title?.trim() || firstLine || "";
          const position = Math.round(
            scroller.scrollTop +
              element.getBoundingClientRect().top -
              scrollerTop,
          );
          if (rowTitle) collected.set(position, { title: rowTitle, position });
        }
      };

      scroller.scrollTop = 0;
      await new Promise((resolve) => setTimeout(resolve, 100));
      let stableBottomChecks = 0;
      for (let attempt = 0; attempt < 1_000; attempt += 1) {
        readRows();
        const previousHeight = scroller.scrollHeight;
        const maxScrollTop = previousHeight - scroller.clientHeight;
        if (scroller.scrollTop >= maxScrollTop) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          readRows();
          if (scroller.scrollHeight === previousHeight) {
            stableBottomChecks += 1;
            if (stableBottomChecks === 2) break;
          } else {
            stableBottomChecks = 0;
          }
        } else {
          stableBottomChecks = 0;
          scroller.scrollTop = Math.min(
            scroller.scrollTop + Math.max(1, scroller.clientHeight * 0.8),
            maxScrollTop,
          );
          await new Promise((resolve) => setTimeout(resolve, 75));
        }
      }

      scroller.scrollTop = initialScrollTop;
      return [...collected.values()].sort(
        (left, right) => left.position - right.position,
      );
    });
  }

  private async openChat(page: Page, chatTitle: string): Promise<void> {
    await this.requireConnection(page);
    const rows = await this.getChatRows(page);
    const index = findExactChatIndex(
      rows.map((row) => row.title),
      chatTitle,
    );
    const target = rows[index]!;
    await page.locator("#pane-side").evaluate((pane, position) => {
      const candidates = [
        pane,
        ...Array.from(pane.querySelectorAll<HTMLElement>("*")),
      ].filter((element) => element.scrollHeight > element.clientHeight + 1);
      const scroller = candidates.reduce(
        (largest, element) =>
          element.scrollHeight > largest.scrollHeight ? element : largest,
        pane as HTMLElement,
      );
      scroller.scrollTop = position;
    }, target.position);
    await page.waitForTimeout(100);
    const visibleRows = await page.locator("#pane-side [role='listitem']").all();
    let visibleIndex = -1;
    for (let rowIndex = 0; rowIndex < visibleRows.length; rowIndex += 1) {
      const title = await visibleRows[rowIndex]!.evaluate((element) => {
        const title = element.querySelector("[title]")?.getAttribute("title");
        const firstLine = (element.textContent ?? "")
          .split("\n")
          .map((line) => line.trim())
          .find(Boolean);
        return title?.trim() || firstLine || "";
      });
      if (title === chatTitle) {
        visibleIndex = rowIndex;
        break;
      }
    }
    if (visibleIndex < 0) {
      throw new Error(`Could not bring WhatsApp chat "${chatTitle}" into view.`);
    }
    await visibleRows[visibleIndex]!.click();
    await page.locator("#main").waitFor({ state: "visible", timeout: 10_000 });
  }
}
