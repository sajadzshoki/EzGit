/**
 * Security response headers (docs/SECURITY.md §7). Applied to every API
 * response. The web app (Nuxt) sets its own headers via `routeRules` —
 * see `apps/web/nuxt.config.ts`.
 */
import type { NextFunction, Request, Response } from 'express';

export interface SecurityHeadersOptions {
  /** Send HSTS (enable when serving over TLS). */
  hsts?: boolean;
}

export function securityHeaders(
  options: SecurityHeadersOptions = {},
): (req: Request, res: Response, next: NextFunction) => void {
  return (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // The API serves JSON only — lock down any embedded context completely.
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    if (options.hsts) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}
