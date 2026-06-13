import { NextResponse } from "next/server";
import { ZodError, ZodType } from "zod";
import { getSession, type AuthUser } from "@/lib/auth";
import { createLogger } from "@/lib/logger";



const logger = createLogger("api");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const badRequest = (m: string, details?: unknown) => new ApiError(400, m, "bad_request", details);
export const unauthorized = (m = "Unauthorized") => new ApiError(401, m, "unauthorized");
export const forbidden = (m = "Forbidden") => new ApiError(403, m, "forbidden");
export const notFound = (m = "Not found") => new ApiError(404, m, "not_found");
export const paymentRequired = (m = "Insufficient credits") => new ApiError(402, m, "insufficient_credits");
export const conflict = (m: string) => new ApiError(409, m, "conflict");

function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: err.message, code: err.code, details: err.details },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", code: "validation_error", details: err.issues },
      { status: 400 }
    );
  }
  logger.error("unhandled route error", { error: (err as Error)?.message, stack: (err as Error)?.stack });
  return NextResponse.json({ error: "Internal server error", code: "internal_error" }, { status: 500 });
}

type RouteContext = { params: Promise<Record<string, string>> };


export function route<R>(
  handler: (args: { req: Request; user: AuthUser; params: Record<string, string> }) => Promise<R>
) {
  return async (req: Request, context?: RouteContext): Promise<NextResponse> => {
    try {
      const user = await getSession();
      if (!user) throw unauthorized();
      const params = context ? await context.params : {};
      const result = await handler({ req, user, params });
      if (result instanceof NextResponse) return result;
      return NextResponse.json(result ?? { success: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}


export function publicRoute<R>(
  handler: (args: { req: Request; params: Record<string, string> }) => Promise<R>
) {
  return async (req: Request, context?: RouteContext): Promise<NextResponse> => {
    try {
      const params = context ? await context.params : {};
      const result = await handler({ req, params });
      if (result instanceof NextResponse) return result;
      return NextResponse.json(result ?? { success: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}


export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, "Validation failed", "validation_error", result.error.issues);
  }
  return result.data;
}
