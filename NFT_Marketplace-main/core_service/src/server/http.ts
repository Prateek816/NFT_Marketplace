import type { NextFunction, Request, RequestHandler, Response } from "express";
import { CoreError, toCoreError } from "../core/errors";

/**
 * Wrap a small async function so route handlers stay tiny:
 * return the data, and it is sent as `{ ok: true, data }`.
 */
export function route(fn: (req: Request) => Promise<unknown> | unknown): RequestHandler {
  return async (req, res, next) => {
    try {
      res.json({ ok: true, data: await fn(req) });
    } catch (error) {
      next(error);
    }
  };
}

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new CoreError("NOT_FOUND", "Route not found", 404));
}

/** Single place where errors become structured JSON. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const e = error as { type?: string };
  const coreError =
    e?.type === "entity.parse.failed"
      ? new CoreError("INVALID_JSON", "Request body is not valid JSON", 400)
      : toCoreError(error);

  if (coreError.status >= 500) console.error("[error]", error);

  res.status(coreError.status).json({
    ok: false,
    error: {
      code: coreError.code,
      message: coreError.message,
      ...(coreError.details ? { details: coreError.details } : {}),
    },
  });
}

/** Minimal CORS (no cookies/credentials are used anywhere). */
export function cors(): RequestHandler {
  const origin = process.env.CORS_ORIGIN?.trim() || "*";
  return (req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}
