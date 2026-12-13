import type { Request, RequestHandler } from "express";

/**
 * Wrap a small async function so handlers stay tiny: return the data and it is
 * sent as `{ ok: true, data }`; throw and the error middleware formats it.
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
