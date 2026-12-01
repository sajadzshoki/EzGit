/**
 * OAuth `state` verification (docs/SECURITY.md §8: "Validate OAuth state").
 * Double-submit pattern: the state travels in the redirect URL and in a
 * short-lived httpOnly cookie; both must match, and the cookie carries an
 * HMAC so a forged cookie cannot pass.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const OAUTH_STATE_COOKIE = 'ezgit_oauth_state';
const STATE_TTL_MS = 10 * 60 * 1000;

export function createOAuthState(secret: string): { state: string; cookieValue: string } {
  const state = randomBytes(24).toString('base64url');
  return { state, cookieValue: sign(state, secret) };
}

export function verifyOAuthState(
  state: string,
  cookieValue: string | undefined,
  secret: string,
): boolean {
  if (state.length === 0 || cookieValue === undefined) return false;
  const expected = sign(state, secret);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cookieValue, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b) && cookieValue.startsWith(`${state}.`);
}

function sign(state: string, secret: string): string {
  const mac = createHmac('sha256', secret).update(state, 'utf8').digest('base64url');
  return `${state}.${mac}`;
}

export const OAUTH_STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env['NODE_ENV'] === 'production',
  path: '/',
  maxAge: STATE_TTL_MS,
};
