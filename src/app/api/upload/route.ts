import { route, badRequest } from "@/lib/http";
import { storage, type StorageCategory } from "@/lib/storage";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api:upload");



const ALLOWED: Record<string, string[]> = {
  avatar: ["video/mp4", "video/webm", "video/quicktime"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
  image: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
  audio: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp3", "audio/x-wav"],
  general: ["video/mp4", "video/webm", "image/png", "image/jpeg", "image/webp", "audio/mpeg", "audio/wav"],
};

const CATEGORY: Record<string, StorageCategory> = {
  avatar: "avatars",
  video: "videos",
  image: "images",
  audio: "audio",
  general: "assets",
};

const MAX_BYTES = 500 * 1024 * 1024; 

export const POST = route(async ({ req, user }) => {
  const formData = await req.formData().catch(() => null);
  if (!formData) throw badRequest("Expected multipart/form-data");

  const file = formData.get("file");
  const type = (formData.get("type") as string) || "general";

  if (!(file instanceof File)) throw badRequest("No file provided");
  if (file.size > MAX_BYTES) throw badRequest("File too large (max 500MB)");

  const allowed = ALLOWED[type] || ALLOWED.general;
  if (!allowed.includes(file.type)) throw badRequest(`Invalid file type: ${file.type}`);

  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  
  const filename = `${user.id}-${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`;
  const category = CATEGORY[type] || "assets";

  const buffer = Buffer.from(await file.arrayBuffer());
  const url = await storage.upload(category, filename, buffer, file.type);

  logger.info("file uploaded", { userId: user.id, category, bytes: file.size, type: file.type });

  
  const kind = file.type.startsWith("video/")
    ? "VIDEO"
    : file.type.startsWith("image/")
      ? "IMAGE"
      : "AUDIO";

  return { url, filename, size: file.size, mimeType: file.type, kind };
});
