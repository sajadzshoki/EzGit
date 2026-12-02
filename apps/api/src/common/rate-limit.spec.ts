/**
 * Rate limiter tests (docs/SECURITY.md §7 — Phase 5 hardening).
 */
import { describe, expect, it } from 'vitest';

import { RateLimiter, rateLimit } from './rate-limit.js';

function limiterWithClock(): { limiter: RateLimiter; advance: (ms: number) => void } {
  let now = 1_000_000;
  const limiter = new RateLimiter(() => now);
  return {
    limiter,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('RateLimiter', () => {
  it('allows up to max requests per window, then rejects', () => {
    const { limiter } = limiterWithClock();
    const rule = { max: 3, windowMs: 60_000 };
    expect(limiter.hit('k', rule).allowed).toBe(true);
    expect(limiter.hit('k', rule).allowed).toBe(true);
    expect(limiter.hit('k', rule).allowed).toBe(true);
    const rejected = limiter.hit('k', rule);
    expect(rejected.allowed).toBe(false);
    expect(rejected.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('refills after the window elapses', () => {
    const { limiter, advance } = limiterWithClock();
    const rule = { max: 1, windowMs: 10_000 };
    expect(limiter.hit('k', rule).allowed).toBe(true);
    expect(limiter.hit('k', rule).allowed).toBe(false);
    advance(10_001);
    expect(limiter.hit('k', rule).allowed).toBe(true);
  });

  it('tracks buckets independently per key', () => {
    const { limiter } = limiterWithClock();
    const rule = { max: 1, windowMs: 60_000 };
    expect(limiter.hit('a', rule).allowed).toBe(true);
    expect(limiter.hit('b', rule).allowed).toBe(true);
    expect(limiter.hit('a', rule).allowed).toBe(false);
  });
});

describe('rateLimit middleware', () => {
  function fakeReqRes(ip = '1.2.3.4') {
    const headers: Record<string, string> = {};
    const req = { ip } as unknown as import('express').Request;
    const res = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    } as unknown as import('express').Response;
    return { req, res, headers };
  }

  it('passes through while under budget and rejects over budget with RATE_LIMITED', () => {
    const { limiter } = limiterWithClock();
    // Use the shared middleware indirectly through a fresh limiter's hit logic
    // (middleware uses the shared instance; exercise it with a unique key).
    const mw = rateLimit('test-mw', { max: 1, windowMs: 60_000 }, () => 'unique-test-key');
    const first = fakeReqRes();
    let firstError: unknown = null;
    mw(first.req, first.res, (error?: unknown) => {
      firstError = error ?? null;
    });
    expect(firstError).toBeNull();
    expect(first.headers['X-RateLimit-Limit']).toBe('1');

    const second = fakeReqRes();
    let secondError: unknown = null;
    mw(second.req, second.res, (error?: unknown) => {
      secondError = error ?? null;
    });
    expect(secondError).not.toBeNull();
    expect((secondError as { code?: string }).code).toBe('RATE_LIMITED');
    expect(second.headers['Retry-After']).toBeDefined();
    expect(limiter).toBeDefined();
  });

  it('skips the check when bucketKey returns null', () => {
    const mw = rateLimit('test-skip', { max: 1, windowMs: 60_000 }, () => null);
    for (let i = 0; i < 5; i += 1) {
      const { req, res } = fakeReqRes();
      let error: unknown = 'unset';
      mw(req, res, (e?: unknown) => {
        error = e ?? null;
      });
      expect(error).toBeNull();
    }
  });
});
