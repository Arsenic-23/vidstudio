import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";
import prisma from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Missing or invalid token" }, { status: 401 });
    }

    const token = authHeader.split("Bearer ")[1];
    const decodedToken = await adminAuth.verifyIdToken(token);
    
    // Find or create user in PostgreSQL
    const user = await prisma.user.upsert({
      where: { email: decodedToken.email! },
      update: {
        name: decodedToken.name || decodedToken.email?.split("@")[0],
        avatar: decodedToken.picture || null,
      },
      create: {
        id: decodedToken.uid,
        email: decodedToken.email!,
        name: decodedToken.name || decodedToken.email?.split("@")[0] || "User",
        passwordHash: "firebase-managed", // Passwords handled by Firebase
        avatar: decodedToken.picture || null,
        credits: 100, // Default signup credits
      },
    });

    const response = NextResponse.json({ user });

    // Set a session cookie for the middleware to read
    response.cookies.set("session-token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Auth sync error:", error);
    return NextResponse.json({ error: "Authentication failed" }, { status: 401 });
  }
}
