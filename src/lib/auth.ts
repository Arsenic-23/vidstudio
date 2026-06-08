import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import prisma from "@/lib/prisma";
import { adminAuth } from "@/lib/firebase/admin";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret";
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  image?: string | null;
  credits: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: object, expiresInSeconds: number = 604800): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresInSeconds });
}

export function verifyToken(token: string): any {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export async function createSession(userOrId: string | any): Promise<string> {
  let userId = typeof userOrId === "string" ? userOrId : userOrId.id;
  let email = typeof userOrId === "string" ? "mock@example.com" : userOrId.email;
  let name = typeof userOrId === "string" ? "Mock User" : userOrId.name;
  let credits = typeof userOrId === "string" ? 100 : userOrId.credits;

  if (typeof userOrId === "string") {
    try {
      const dbUser = await prisma.user.findUnique({ where: { id: userOrId } });
      if (dbUser) {
        email = dbUser.email;
        name = dbUser.name;
        credits = dbUser.credits;
      }
    } catch {}
  }

  const token = generateToken({ userId, email, name, credits }, 604800); // 7 days in seconds
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  try {
    await prisma.session.create({
      data: {
        userId,
        token,
        expiresAt,
      },
    });
  } catch {
    // Ignore session table insert errors for database-free execution
  }

  return token;
}

export async function getSession(): Promise<AuthUser | null> {
  const headersList = await headers();
  const authHeader = headersList.get("authorization");
  let token = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split("Bearer ")[1];
  }

  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get("session-token")?.value;
  }

  if (!token) return null;

  try {
    // Attempt Firebase verification
    const decoded = await adminAuth.verifyIdToken(token);
    
    // Fetch from Postgres
    const dbUser = await prisma.user.findUnique({
      where: { email: decoded.email }
    });

    if (dbUser) {
      return {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        image: dbUser.avatar || decoded.picture || null,
        credits: dbUser.credits,
      };
    }
    
    return {
      id: decoded.uid,
      email: decoded.email || "",
      name: decoded.name || "User",
      image: decoded.picture,
      credits: 100,
    };
  } catch (err) {
    // Fallback to legacy JWT verification
    const decoded = verifyToken(token);
    if (!decoded) return null;

    try {
      const session = await prisma.session.findUnique({
        where: { token },
        include: { user: true },
      });

      if (session && session.expiresAt >= new Date()) {
        return {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          image: session.user.avatar,
          credits: session.user.credits,
        };
      }
    } catch {
      // DB offline fallback
    }

    return {
      id: decoded.userId || "mock-user-id",
      email: decoded.email || "mock@example.com",
      name: decoded.name || "Mock User",
      credits: decoded.credits ?? 100,
    };
  }
}

export async function deleteSession(token: string): Promise<void> {
  try {
    await prisma.session.delete({ where: { token } });
  } catch {
    // Ignore DB delete failures
  }
}

export async function generateResetToken(email: string): Promise<string> {
  const token = generateToken({ email, purpose: "reset" }, 3600); // 1 hour

  try {
    await prisma.passwordReset.create({
      data: {
        email,
        token,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  } catch {
    // Ignore DB insert failures
  }

  return token;
}
