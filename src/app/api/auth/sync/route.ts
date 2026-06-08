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
      },
      create: {
        id: decodedToken.uid,
        email: decodedToken.email!,
        name: decodedToken.name || decodedToken.email?.split("@")[0] || "User",
        passwordHash: "firebase-managed", // Passwords handled by Firebase
        credits: 100, // Default signup credits
      },
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Auth sync error:", error);
    return NextResponse.json({ error: "Authentication failed" }, { status: 401 });
  }
}
