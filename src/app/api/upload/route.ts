import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";

/**
 * File Upload API
 * Handles uploads for: avatars, custom videos, custom images, audio
 * In production, this would upload to S3-compatible storage (Hetzner)
 */

export async function POST(req: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const type = formData.get("type") as string || "general";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file size (500MB max)
    if (file.size > 500 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 500MB)" }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = {
      avatar: ["video/mp4", "video/webm", "video/quicktime"],
      video: ["video/mp4", "video/webm", "video/quicktime"],
      image: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
      audio: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp3"],
      general: ["video/mp4", "video/webm", "image/png", "image/jpeg", "audio/mpeg", "audio/wav"],
    };

    const allowed = allowedTypes[type as keyof typeof allowedTypes] || allowedTypes.general;
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ error: `Invalid file type: ${file.type}` }, { status: 400 });
    }

    // Generate unique filename
    const ext = file.name.split(".").pop() || "bin";
    const filename = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    // In production: upload to S3/Hetzner storage
    // For development: save to local uploads directory
    const uploadDir = join(process.cwd(), "public", "uploads", type);
    await mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    const filepath = join(uploadDir, filename);
    await writeFile(filepath, buffer);

    const url = `/uploads/${type}/${filename}`;

    return NextResponse.json({
      url,
      filename,
      size: file.size,
      type: file.type,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
