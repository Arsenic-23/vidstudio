

const encoder = new TextEncoder();

async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return toHex(new Uint8Array(digest));
}

async function hmac(key: Uint8Array, data: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as unknown as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data) as unknown as ArrayBuffer);
  return new Uint8Array(sig);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}


function encodeRfc3986(str: string, keepSlash = false): string {
  return str
    .split(keepSlash ? /(\/)/ : /(?:)/)
    .map((seg) =>
      seg === "/"
        ? seg
        : encodeURIComponent(seg).replace(
            /[!'()*]/g,
            (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()
          )
    )
    .join("");
}

export interface S3SignerConfig {
  endpoint: string; 
  bucket: string;
  region: string;
  accessKey: string;
  secretKey: string;
  
  forcePathStyle?: boolean;
}

export interface SignedRequest {
  url: string;
  headers: Record<string, string>;
}

export class S3Signer {
  constructor(private cfg: S3SignerConfig) {}

  
  objectUrl(key: string): string {
    const endpoint = this.cfg.endpoint.replace(/\/+$/, "");
    if (this.cfg.forcePathStyle === false) {
      const u = new URL(endpoint);
      return `${u.protocol}//${this.cfg.bucket}.${u.host}/${encodeRfc3986(key, true)}`;
    }
    return `${endpoint}/${this.cfg.bucket}/${encodeRfc3986(key, true)}`;
  }

  
  async sign(
    method: "GET" | "PUT" | "DELETE" | "HEAD",
    key: string,
    payload?: Uint8Array,
    contentType?: string
  ): Promise<SignedRequest> {
    const url = new URL(this.objectUrl(key));
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); 
    const dateStamp = amzDate.slice(0, 8);

    const payloadHash = payload ? await sha256Hex(payload) : await sha256Hex("");

    const headers: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (contentType) headers["content-type"] = contentType;

    const signedHeaderKeys = Object.keys(headers).sort();
    const canonicalHeaders = signedHeaderKeys.map((h) => `${h}:${headers[h]}\n`).join("");
    const signedHeaders = signedHeaderKeys.join(";");

    const canonicalRequest = [
      method,
      encodeRfc3986(decodeURIComponent(url.pathname), true),
      "", 
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const scope = `${dateStamp}/${this.cfg.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      scope,
      await sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = await hmac(encoder.encode(`AWS4${this.cfg.secretKey}`), dateStamp);
    const kRegion = await hmac(kDate, this.cfg.region);
    const kService = await hmac(kRegion, "s3");
    const kSigning = await hmac(kService, "aws4_request");
    const signature = toHex(await hmac(kSigning, stringToSign));

    headers["authorization"] =
      `AWS4-HMAC-SHA256 Credential=${this.cfg.accessKey}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return { url: url.toString(), headers };
  }
}
