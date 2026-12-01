import { describe, expect, it } from 'vitest';

import { AppError } from '@ezgit/shared-types';

import { ApiClient } from './useApi';

type Fetcher = typeof $fetch;

function fakeFetch(handler: (url: string, init?: Record<string, unknown>) => unknown): Fetcher {
  return ((url: string, init?: Record<string, unknown>) =>
    Promise.resolve(handler(String(url), init))) as unknown as Fetcher;
}

describe('ApiClient', () => {
  it('unwraps successful envelopes', async () => {
    const client = new ApiClient(
      '/api/v1',
      fakeFetch(() => ({ data: { hello: 'world' } })),
    );
    await expect(client.get('/thing')).resolves.toEqual({ hello: 'world' });
  });

  it('throws AppError with the API error code on failure envelopes', async () => {
    const client = new ApiClient(
      '/api/v1',
      fakeFetch(() => ({
        error: {
          code: 'GITHUB_RATE_LIMITED',
          message: 'slow down',
          details: { retryAfterSeconds: 5 },
        },
      })),
    );
    const error = await client.post('/projects').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('GITHUB_RATE_LIMITED');
    expect((error as AppError).details).toEqual({ retryAfterSeconds: 5 });
  });

  it('maps transport failures to GITHUB_UPSTREAM_ERROR', async () => {
    const client = new ApiClient(
      '/api/v1',
      fakeFetch(() => {
        throw new TypeError('network down');
      }),
    );
    const error = await client.get('/projects').catch((e: unknown) => e);
    expect((error as AppError).code).toBe('GITHUB_UPSTREAM_ERROR');
  });

  it('unwraps error payloads surfaced by $fetch exceptions', async () => {
    const client = new ApiClient(
      '/api/v1',
      fakeFetch(() => {
        const err = Object.assign(new Error('conflict'), {
          data: { error: { code: 'PROJECT_NAME_COLLISION', message: 'taken' } },
        });
        throw err;
      }),
    );
    const error = await client.post('/projects').catch((e: unknown) => e);
    expect((error as AppError).code).toBe('PROJECT_NAME_COLLISION');
  });

  it('always sends cookies (httpOnly session)', async () => {
    const seen: Record<string, unknown>[] = [];
    const client = new ApiClient(
      '/api/v1',
      fakeFetch((_url, init) => {
        seen.push(init ?? {});
        return { data: null };
      }),
    );
    await client.delete('/github/connection');
    expect(seen[0]?.['credentials']).toBe('include');
    expect(seen[0]?.['method']).toBe('DELETE');
  });
});
