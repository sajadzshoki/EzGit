/**
 * In-memory token-bucket rate limiting (docs/SECURITY.md §7 — Phase 5
 * hardening). Per-instance by design (MVP, single-node deployments); a shared
 * store (Redis) replaces this seam when the API scales out.
 */
import type { NextFunction, Request, Response } from 'express';

import { AppError } from '@ezgit/shared-types';

export interface RateLimitRule {
  /** Bucket size — max requests per window. */
  max: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  /** Seconds until the bucket refills (for `Retry-After`). */
  retryAfterSeconds: number;
  remaining: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  readonly #buckets = new Map<string, Bucket>();
  readonly #now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.#now = now;
    // Opportunistic sweep so abandoned keys don't grow without bound.
    const sweeper = setInterval(() => this.#sweep(), 60_000);
    sweeper.unref();
  }

  /** Consumes one token for `key`; returns the decision. */
  hit(key: string, rule: RateLimitRule): RateLimitDecision {
    const now = this.#now();
    const bucket = this.#buckets.get(key);
    if (bucket === undefined || bucket.resetAt <= now) {
      this.#buckets.set(key, { count: 1, resetAt: now + rule.windowMs });
      return { allowed: true, retryAfterSeconds: 0, remaining: rule.max - 1 };
    }
    if (bucket.count >= rule.max) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
        remaining: 0,
      };
    }
    bucket.count += 1;
    return { allowed: true, retryAfterSeconds: 0, remaining: rule.max - bucket.count };
  }

  reset(): void {
    this.#buckets.clear();
  }

  #sweep(): void {
    const now = this.#now();
    for (const [key, bucket] of this.#buckets) {
      if (bucket.resetAt <= now) this.#buckets.delete(key);
    }
  }
}

/** Shared limiter instance (per-process). */
export const rateLimiter = new RateLimiter();

/**
 * Express middleware factory. `bucketKey` derives the key (e.g. per IP+route,
 * or per user+route); `rule` sets the budget. Violations return the standard
 * ApiFailure envelope with `RATE_LIMITED`.
 */
export function rateLimit(
  name: string,
  rule: RateLimitRule,
  bucketKey: (req: Request) => string | null = (req) => req.ip ?? 'unknown',
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    const key = bucketKey(req);
    if (key === null) return next(); // not rate-limited (e.g. read-only traffic)
    const decision = rateLimiter.hit(`${name}:${key}`, rule);
    res.setHeader('X-RateLimit-Limit', String(rule.max));
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      next(
        new AppError('RATE_LIMITED', {
          message: 'Too many requests — slow down',
          details: { retryAfterSeconds: decision.retryAfterSeconds },
        }),
      );
      return;
    }
    next();
  };
}
