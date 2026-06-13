

import { createLogger } from "./logger";

const logger = createLogger("async");

export class TimeoutError extends Error {
  constructor(ms: number, label?: string) {
    super(`Operation${label ? ` "${label}"` : ""} timed out after ${ms}ms`);
    this.name = "TimeoutError";
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
    public body?: string
  ) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}


export async function withTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label?: string
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError(ms, label));
    }, ms);
  });

  try {
    return await Promise.race([fn(controller.signal), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}


export async function softTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  ms: number,
  fallback: T,
  label?: string
): Promise<T> {
  try {
    return await withTimeout(fn, ms, label);
  } catch (err) {
    logger.debug("softTimeout fell back", { label, error: (err as Error).message });
    return fallback;
  }
}

export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  label?: string;
  
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

export async function retry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    attempts = 3,
    baseDelayMs = 400,
    maxDelayMs = 8_000,
    label,
    shouldRetry = defaultShouldRetry,
  } = options;

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= attempts || !shouldRetry(err, attempt)) break;
      const backoff = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitter = backoff * 0.25 * Math.random();
      const delay = Math.round(backoff + jitter);
      logger.warn("retrying after failure", {
        label,
        attempt,
        nextDelayMs: delay,
        error: (err as Error).message,
      });
      await sleep(delay);
    }
  }
  throw lastError;
}


function defaultShouldRetry(error: unknown): boolean {
  if (error instanceof HttpError) return error.status >= 500 || error.status === 429;
  if (error instanceof TimeoutError) return true;
  return true; 
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface FetchJsonOptions extends Omit<RequestInit, "signal"> {
  timeoutMs?: number;
  retry?: RetryOptions | false;
  
  acceptStatuses?: number[];
}


export async function fetchJson<T = unknown>(
  url: string,
  options: FetchJsonOptions = {}
): Promise<T> {
  const { timeoutMs = 15_000, retry: retryOpts, acceptStatuses = [], ...init } = options;

  const run = () =>
    withTimeout(async (signal) => {
      const res = await fetch(url, { ...init, signal });
      if (!res.ok && !acceptStatuses.includes(res.status)) {
        const body = await res.text().catch(() => "");
        throw new HttpError(res.status, url, body.slice(0, 500));
      }
      
      const text = await res.text();
      return (text ? JSON.parse(text) : null) as T;
    }, timeoutMs, url);

  if (retryOpts === false) return run();
  return retry(run, { label: url, ...retryOpts });
}
