import { describe, expect, it } from 'vitest';

import { FakeDatabase } from '../test-support/fake-database.js';
import { SessionService, hashToken } from './session.service.js';

describe('SessionService', () => {
  it('creates a session storing only the token hash', async () => {
    const db = new FakeDatabase();
    const service = new SessionService(db, 30);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });

    const { token, session } = await service.create(user.id);

    expect(token.length).toBeGreaterThan(20);
    expect(session.tokenHash).toBe(hashToken(token));
    expect(session.tokenHash).not.toBe(token);
  });

  it('validates a live token and returns the session', async () => {
    const db = new FakeDatabase();
    const service = new SessionService(db, 30);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });
    const { token } = await service.create(user.id);

    const session = await service.validate(token);
    expect(session?.userId).toBe(user.id);
  });

  it('rejects unknown, malformed, and expired tokens', async () => {
    const db = new FakeDatabase();
    const service = new SessionService(db, 30);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });

    expect(await service.validate('short')).toBeNull();
    expect(await service.validate('x'.repeat(40))).toBeNull();

    const { token, session } = await service.create(user.id);
    // Force expiry.
    const row = db.sessions.get(session.id)!;
    row.expiresAt = new Date(Date.now() - 1000);
    expect(await service.validate(token)).toBeNull();
    expect(db.sessions.has(session.id)).toBe(false); // purged
  });

  it('destroys a session on sign-out', async () => {
    const db = new FakeDatabase();
    const service = new SessionService(db, 30);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });
    const { token, session } = await service.create(user.id);

    await service.destroy(session.id);
    expect(await service.validate(token)).toBeNull();
  });

  it('issues secure cookie options (httpOnly, sameSite)', () => {
    const service = new SessionService(new FakeDatabase(), 30);
    const options = service.cookieOptions();
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe('lax');
    expect(options.path).toBe('/');
    expect(options.maxAge).toBeGreaterThan(0);
  });
});
