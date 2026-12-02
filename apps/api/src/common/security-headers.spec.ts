/** Security response headers (docs/SECURITY.md §7). */
import { describe, expect, it } from 'vitest';

import { securityHeaders } from './security-headers.js';

function collect(options?: Parameters<typeof securityHeaders>[0]): Record<string, string> {
  const headers: Record<string, string> = {};
  const res = {
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
  } as never;
  securityHeaders(options)({} as never, res, () => undefined);
  return headers;
}

describe('securityHeaders', () => {
  it('sets the baseline header set', () => {
    const headers = collect();
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    expect(headers['Cache-Control']).toBe('no-store');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('enables HSTS only when requested (TLS deployments)', () => {
    const headers = collect({ hsts: true });
    expect(headers['Strict-Transport-Security']).toContain('max-age=');
  });
});
