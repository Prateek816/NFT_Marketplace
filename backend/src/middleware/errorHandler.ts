import type { NextFunction, Request, Response } from "express";
import { CoreError, toCoreError } from "@coreforge/core-service";

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new CoreError("NOT_FOUND", "Route not found", 404));
}

/** The single place where errors become structured JSON. */
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  const parseFailed = (error as { type?: string })?.type === "entity.parse.failed";
  const e = parseFailed
    ? new CoreError("INVALID_JSON", "Request body is not valid JSON", 400)
    : toCoreError(error);

  if (e.status >= 500) console.error("[error]", error);

  res.status(e.status).json({
    ok: false,
    error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) },
  });
}
