

import { writeFile, unlink, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { S3Signer, type S3SignerConfig } from "./s3-signer";
import { retry, withTimeout } from "./async";
import { createLogger } from "./logger";

const logger = createLogger("storage");

export type StorageCategory =
  | "audio"
  | "videos"
  | "images"
  | "assets"
  | "renders"
  | "timelines"
  | "thumbnails"
  | "avatars";

function getSignerConfig(): S3SignerConfig | null {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKey = process.env.S3_ACCESS_KEY;
  const secretKey = process.env.S3_SECRET_KEY;
  const region = process.env.S3_REGION || "us-east-1";
  if (!endpoint || !bucket || !accessKey || !secretKey) return null;
  return {
    endpoint,
    bucket,
    region,
    accessKey,
    secretKey,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  };
}


function publicBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

export class StorageService {
  private signerCfg: S3SignerConfig | null;
  private signer: S3Signer | null;
  private localBasePath: string;

  constructor() {
    this.signerCfg = getSignerConfig();
    this.signer = this.signerCfg ? new S3Signer(this.signerCfg) : null;
    this.localBasePath = join(process.cwd(), "public", "storage");
  }

  get isCloud(): boolean {
    return this.signer !== null;
  }

  async upload(
    category: StorageCategory,
    filename: string,
    data: Buffer | Uint8Array,
    contentType?: string
  ): Promise<string> {
    const key = `${category}/${filename}`;
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

    if (this.signer) {
      return this.uploadToS3(key, bytes, contentType);
    }
    return this.uploadToLocal(key, bytes);
  }

  
  getUrl(category: StorageCategory, filename: string): string {
    const key = `${category}/${filename}`;
    if (this.signer) return this.signer.objectUrl(key);
    return `${publicBaseUrl()}/storage/${key}`;
  }

  
  absolutize(url: string): string {
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith("/")) return `${publicBaseUrl()}${url}`;
    return url;
  }

  async delete(category: StorageCategory, filename: string): Promise<void> {
    const key = `${category}/${filename}`;
    if (this.signer) {
      const { url, headers } = await this.signer.sign("DELETE", key);
      await fetch(url, { method: "DELETE", headers }).catch((e) =>
        logger.warn("s3 delete failed", { key, error: e.message })
      );
      return;
    }
    const filepath = join(this.localBasePath, key);
    try {
      await unlink(filepath);
    } catch {
      
    }
  }

  async exists(category: StorageCategory, filename: string): Promise<boolean> {
    const key = `${category}/${filename}`;
    if (this.signer) {
      const { url, headers } = await this.signer.sign("HEAD", key);
      const res = await fetch(url, { method: "HEAD", headers }).catch(() => null);
      return res?.ok ?? false;
    }
    return existsSync(join(this.localBasePath, key));
  }

  private async uploadToS3(
    key: string,
    data: Uint8Array,
    contentType?: string
  ): Promise<string> {
    return retry(
      async () => {
        const { url, headers } = await this.signer!.sign("PUT", key, data, contentType);
        await withTimeout(
          async (signal) => {
            const res = await fetch(url, {
              method: "PUT",
              headers,
              body: data as unknown as BodyInit,
              signal,
            });
            if (!res.ok) {
              const body = await res.text().catch(() => "");
              throw new Error(`S3 upload ${res.status}: ${body.slice(0, 300)}`);
            }
          },
          30_000,
          `s3:put:${key}`
        );
        logger.info("uploaded to s3", { key, bytes: data.byteLength });
        return this.signer!.objectUrl(key);
      },
      { attempts: 3, label: `s3-upload:${key}` }
    );
  }

  private async uploadToLocal(key: string, data: Uint8Array): Promise<string> {
    const filepath = join(this.localBasePath, key);
    const dir = filepath.substring(0, filepath.lastIndexOf("/"));
    await mkdir(dir, { recursive: true });
    await writeFile(filepath, data as unknown as Uint8Array);
    logger.debug("uploaded to local fs", { key });
    return `${publicBaseUrl()}/storage/${key}`;
  }
}

export const storage = new StorageService();
