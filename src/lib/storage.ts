/**
 * Storage Service (Module 13)
 * Handles file storage for: audio, videos, images, assets, renders, timelines, thumbnails
 * Uses S3-compatible API for Hetzner Cloud Storage in production
 * Falls back to local filesystem in development
 */

import { writeFile, readFile, unlink, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";

export interface StorageConfig {
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  region: string;
}

export type StorageCategory =
  | "audio"
  | "videos"
  | "images"
  | "assets"
  | "renders"
  | "timelines"
  | "thumbnails"
  | "avatars";

const getConfig = (): StorageConfig | null => {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKey = process.env.S3_ACCESS_KEY;
  const secretKey = process.env.S3_SECRET_KEY;
  const region = process.env.S3_REGION || "eu-central-1";

  if (!endpoint || !bucket || !accessKey || !secretKey) return null;
  return { endpoint, bucket, accessKey, secretKey, region };
};

export class StorageService {
  private config: StorageConfig | null;
  private localBasePath: string;

  constructor() {
    this.config = getConfig();
    this.localBasePath = join(process.cwd(), "public", "storage");
  }

  /**
   * Upload a file to storage
   */
  async upload(
    category: StorageCategory,
    filename: string,
    data: Buffer | Uint8Array,
    contentType?: string
  ): Promise<string> {
    const key = `${category}/${filename}`;

    if (this.config) {
      return this.uploadToS3(key, data, contentType);
    }

    return this.uploadToLocal(key, data);
  }

  /**
   * Get a file URL from storage
   */
  getUrl(category: StorageCategory, filename: string): string {
    const key = `${category}/${filename}`;

    if (this.config) {
      return `${this.config.endpoint}/${this.config.bucket}/${key}`;
    }

    return `/storage/${key}`;
  }

  /**
   * Delete a file from storage
   */
  async delete(category: StorageCategory, filename: string): Promise<void> {
    const key = `${category}/${filename}`;

    if (this.config) {
      return this.deleteFromS3(key);
    }

    return this.deleteFromLocal(key);
  }

  /**
   * Check if file exists
   */
  async exists(category: StorageCategory, filename: string): Promise<boolean> {
    const key = `${category}/${filename}`;

    if (this.config) {
      return this.existsInS3(key);
    }

    const filepath = join(this.localBasePath, key);
    return existsSync(filepath);
  }

  // S3-compatible operations (Hetzner Cloud Storage)
  private async uploadToS3(key: string, data: Buffer | Uint8Array, contentType?: string): Promise<string> {
    const config = this.config!;
    const url = `${config.endpoint}/${config.bucket}/${key}`;

    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": contentType || "application/octet-stream",
        Authorization: `AWS ${config.accessKey}:${config.secretKey}`,
      },
      body: data as any,
    });

    if (!response.ok) {
      throw new Error(`S3 upload failed: ${response.statusText}`);
    }

    return url;
  }

  private async deleteFromS3(key: string): Promise<void> {
    const config = this.config!;
    const url = `${config.endpoint}/${config.bucket}/${key}`;

    await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `AWS ${config.accessKey}:${config.secretKey}`,
      },
    });
  }

  private async existsInS3(key: string): Promise<boolean> {
    const config = this.config!;
    const url = `${config.endpoint}/${config.bucket}/${key}`;

    const response = await fetch(url, {
      method: "HEAD",
      headers: {
        Authorization: `AWS ${config.accessKey}:${config.secretKey}`,
      },
    });

    return response.ok;
  }

  // Local filesystem operations (development)
  private async uploadToLocal(key: string, data: Buffer | Uint8Array): Promise<string> {
    const filepath = join(this.localBasePath, key);
    const dir = filepath.substring(0, filepath.lastIndexOf("/"));

    await mkdir(dir, { recursive: true });
    await writeFile(filepath, data);

    return `/storage/${key}`;
  }

  private async deleteFromLocal(key: string): Promise<void> {
    const filepath = join(this.localBasePath, key);
    try {
      await unlink(filepath);
    } catch {
      // File doesn't exist, ignore
    }
  }
}

// Singleton instance
export const storage = new StorageService();
