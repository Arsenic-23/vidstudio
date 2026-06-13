

import { join } from "path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { createLogger } from "./logger";

const logger = createLogger("envato");

export interface EnvatoSearchResult {
  title: string;
  detailUrl: string;
  thumbnailUrl: string;
  previewVideoUrl: string | null;
  duration: string | null;
}

const STORAGE_BASE = join(process.cwd(), "public", "storage");
const SESSION_DIR = join(STORAGE_BASE, ".envato-session");
const COOKIES_PATH = join(SESSION_DIR, "cookies.json");

function ensureDirs() {
  if (!existsSync(SESSION_DIR)) mkdirSync(SESSION_DIR, { recursive: true });
}

function randomDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class EnvatoScraper {
  private browser: any = null;
  private isLoggedIn = false;
  
  private queue: Promise<unknown> = Promise.resolve();

  private get email() { return process.env.ENVATO_ELEMENTS_EMAIL || ""; }
  private get password() { return process.env.ENVATO_ELEMENTS_PASSWORD || ""; }
  private get headless() { return process.env.ENVATO_HEADLESS !== "false"; }
  isConfigured() { return Boolean(this.email && this.password); }

  
  private withLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    
    this.queue = run.then(() => undefined, () => undefined);
    return run;
  }

  private async ensureBrowser(): Promise<any> {
    if (this.browser) return this.browser;
    ensureDirs();
    const puppeteerExtra = (await import("puppeteer-extra")).default;
    const StealthPlugin = (await import("puppeteer-extra-plugin-stealth")).default;
    puppeteerExtra.use(StealthPlugin());
    this.browser = await puppeteerExtra.launch({
      headless: this.headless,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--window-size=1920,1080",
      ],
      defaultViewport: { width: 1920, height: 1080 },
    });
    logger.info("browser launched");
    return this.browser;
  }

  private async newPage(): Promise<any> {
    const browser = await this.ensureBrowser();
    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
    
    try {
      if (existsSync(COOKIES_PATH)) {
        const cookies = JSON.parse(readFileSync(COOKIES_PATH, "utf-8"));
        if (Array.isArray(cookies) && cookies.length) await page.setCookie(...cookies);
      }
    } catch (err) {
      logger.warn("cookie restore failed", { error: (err as Error).message });
    }
    return page;
  }

  private async loginOnPage(page: any): Promise<boolean> {
    if (!this.isConfigured()) return false;
    try {
      await page.goto("https://account.envato.com/sign_in", { waitUntil: "networkidle2", timeout: 30000 });
      await randomDelay(1500, 3000);
      const emailSel = 'input[type="email"], input[name="user[login]"], input[id="user_login"]';
      await page.waitForSelector(emailSel, { timeout: 15000 });
      await page.type(emailSel, this.email, { delay: 60 });
      const passSel = 'input[type="password"], input[name="user[password]"], input[id="user_password"]';
      await page.type(passSel, this.password, { delay: 60 });
      await page.click('button[type="submit"], input[type="submit"]');
      await page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30000 }).catch(() => {});
      const url = page.url();
      if (url.includes("sign_in") || url.includes("login")) {
        logger.warn("login failed, staying anonymous");
        return false;
      }
      try {
        const cookies = await page.cookies();
        writeFileSync(COOKIES_PATH, JSON.stringify(cookies, null, 2));
      } catch {}
      this.isLoggedIn = true;
      logger.info("login successful");
      return true;
    } catch (err) {
      logger.warn("login error", { error: (err as Error).message });
      return false;
    }
  }

  async search(query: string, maxResults: number, signal?: AbortSignal): Promise<EnvatoSearchResult[]> {
    return this.withLock(async () => {
      if (signal?.aborted) return [];
      let page: any;
      try {
        page = await this.newPage();
        if (this.isConfigured() && !this.isLoggedIn) {
          await this.loginOnPage(page);
        }
        const searchTerm = query.trim().replace(/\s+/g, "+");
        const searchUrl = `https://elements.envato.com/stock-video/${encodeURIComponent(searchTerm)}`;
        await page.goto(searchUrl, { waitUntil: "networkidle2", timeout: 30000 });
        await page.waitForSelector("video", { timeout: 12000 }).catch(() => {});
        if (signal?.aborted) return [];

        const results: EnvatoSearchResult[] = await page.evaluate((max: number) => {
          const items: any[] = [];
          const anchors = document.querySelectorAll('a[data-testid="item-link"]');
          for (let i = 0; i < anchors.length && items.length < max; i++) {
            const anchor = anchors[i] as HTMLAnchorElement;
            let detailUrl = anchor.href;
            if (!detailUrl) continue;
            if (detailUrl.startsWith("/")) detailUrl = `https://elements.envato.com${detailUrl}`;
            let curr: HTMLElement | null = anchor;
            let video: HTMLVideoElement | null = null;
            while (curr && !video) {
              video = curr.querySelector("video");
              if (!video) curr = curr.parentElement;
            }
            const previewVideoUrl = video?.src || video?.querySelector("source")?.src || null;
            if (!previewVideoUrl) continue;
            const thumbnailUrl = video?.getAttribute("poster") || "";
            const heading = anchor.querySelector('h3, h4, [class*="title"], [class*="Title"]');
            let title = heading?.textContent?.trim() || anchor.getAttribute("aria-label") || anchor.title || "";
            if (!title) {
              const slug = detailUrl.split("/").pop() || "";
              title = slug.replace(/-[A-Z0-9]{7}$/, "").replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
            }
            const durationEl = curr?.querySelector('time, [class*="duration"], [class*="Duration"]');
            items.push({
              title: title || `Envato Video ${items.length + 1}`,
              detailUrl,
              thumbnailUrl,
              previewVideoUrl,
              duration: durationEl?.textContent?.trim() || null,
            });
          }
          return items;
        }, maxResults);

        logger.info("search complete", { query, count: results.length });
        return results;
      } catch (err) {
        logger.warn("search error", { query, error: (err as Error).message });
        return [];
      } finally {
        if (page) await page.close().catch(() => {});
      }
    });
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
      this.isLoggedIn = false;
    }
  }
}

let instance: EnvatoScraper | null = null;
function getScraper(): EnvatoScraper {
  if (!instance) instance = new EnvatoScraper();
  return instance;
}


export async function searchEnvatoElements(
  query: string,
  maxResults = 5,
  signal?: AbortSignal
): Promise<EnvatoSearchResult[]> {
  
  if (process.env.ENVATO_DISABLED === "true") return [];
  try {
    return await getScraper().search(query, maxResults, signal);
  } catch (err) {
    logger.warn("scraper unavailable", { error: (err as Error).message });
    return [];
  }
}

export async function closeEnvatoScraper(): Promise<void> {
  if (instance) await instance.close();
}
