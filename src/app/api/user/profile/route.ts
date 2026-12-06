import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/api-helpers";
import { hashPassword, verifyPassword } from "@/lib/auth";

/**
 * GET /api/user/profile
 * Returns the authenticated user's profile details.
 */
export const GET = withAuth(async (_req: Request, user: { id: string }) => {
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        credits: true,
        createdAt: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: dbUser });
  } catch (error) {
    console.error("Fetch user profile error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});

/**
 * PATCH /api/user/profile
 * Updates user display name and/or changes password after verifying the current password.
 */
export const PATCH = withAuth(async (req: Request, user: { id: string }) => {
  try {
    const body = await req.json();
    const { name, currentPassword, newPassword } = body as {
      name?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        credits: true,
        passwordHash: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updateData: { name?: string; passwordHash?: string } = {};

    if (typeof name === "string") {
      const trimmed = name.trim();
      if (trimmed.length < 1 || trimmed.length > 80) {
        return NextResponse.json(
          { error: "Name must be between 1 and 80 characters" },
          { status: 400 }
        );
      }
      updateData.name = trimmed;
    }

    if (newPassword !== undefined) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password" },
          { status: 400 }
        );
      }
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters" },
          { status: 400 }
        );
      }
      const isValid = await verifyPassword(currentPassword, dbUser.passwordHash);
      if (!isValid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 403 }
        );
      }
      updateData.passwordHash = await hashPassword(newPassword);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid profile fields provided" },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        avatar: true,
        credits: true,
      },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        image: updated.avatar,
        credits: updated.credits,
      },
    });
  } catch (error) {
    console.error("Update user profile error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
