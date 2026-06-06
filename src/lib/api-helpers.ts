import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export type ApiHandler = (
  req: Request,
  context?: any
) => Promise<NextResponse>;

export function withAuth(handler: (req: Request, user: any, context?: any) => Promise<NextResponse>): ApiHandler {
  return async (req: Request, context?: any) => {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handler(req, user, context);
  };
}

export function apiError(message: string, status: number = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function apiSuccess(data: any, status: number = 200) {
  return NextResponse.json(data, { status });
}
