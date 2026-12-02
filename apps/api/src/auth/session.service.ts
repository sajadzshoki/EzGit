/**
 * Server-side sessions (docs/SECURITY.md §1). The cookie carries a random
 * opaque token; only its SHA-256 hash is stored. Expiry is enforced on every
 * validation; rotation happens on sign-in (new token each time).
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import type { Database, SessionRecord } from '../db/database.port.js';

/** DI token for the server-side session service. */
export const SESSION_SERVICE = Symbol('SESSION_SERVICE');

export const SESSION_COOKIE = 'ezgit_session';

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export class SessionService {
  readonly #db: Database;
  readonly #ttlMs: number;

  constructor(db: Database, ttlDays: number) {
    this.#db = db;
    this.#ttlMs = ttlDays * 24 * 60 * 60 * 1000;
  }

  async create(userId: string): Promise<{ token: string; session: SessionRecord }> {
    this.#maybeSweep();
    const token = randomBytes(32).toString('base64url');
    const session = await this.#db.createSession({
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + this.#ttlMs),
    });
    return { token, session };
  }

  /** Returns the session for a valid, unexpired token; null otherwise. */
  async validate(token: string): Promise<SessionRecord | null> {
    this.#maybeSweep();
    if (token.length < 20 || token.length > 128) return null;
    const session = await this.#db.findSessionByTokenHash(hashToken(token));
    if (session === null) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.#db.deleteSession(session.id);
      return null;
    }
    // Constant-time sanity check against hash confusion (defense in depth).
    const recomputed = Buffer.from(hashToken(token), 'hex');
    const stored = Buffer.from(session.tokenHash, 'hex');
    if (recomputed.length !== stored.length || !timingSafeEqual(recomputed, stored)) {
      return null;
    }
    return session;
  }

  async destroy(sessionId: string): Promise<void> {
    await this.#db.deleteSession(sessionId);
  }

  #lastSweepAt = 0;

  /** Housekeeping at most every 10 minutes (docs/DEVELOPMENT-GUIDELINES §R). */
  #maybeSweep(): void {
    const now = Date.now();
    if (now - this.#lastSweepAt < 10 * 60_000) return;
    this.#lastSweepAt = now;
    void this.#db.pruneExpiredSessions().catch(() => undefined);
  }

  cookieOptions(maxAgeMs = this.#ttlMs): {
    httpOnly: true;
    sameSite: 'lax';
    secure: boolean;
    path: '/';
    maxAge: number;
  } {
    return {
      httpOnly: true,
      sameSite: 'lax',
      // Secure requires HTTPS; enabled outside local development.
      secure: process.env['NODE_ENV'] === 'production',
      path: '/',
      maxAge: maxAgeMs,
    };
  }
}
