/**
 * GitHubClient mock helpers — offline fixtures standing in for the GitHub
 * API (docs/DEVELOPMENT-GUIDELINES.md §8).
 */
import type { FetchLike } from '../github/github.client.js';

export interface FakeRoute {
  method?: string;
  url: string | RegExp;
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export function makeFakeFetch(routes: FakeRoute[]): {
  fetch: FetchLike;
  calls: RecordedRequest[];
} {
  const calls: RecordedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === 'string' ? input : String(input);
    const method = init?.method ?? 'GET';
    const headers = Object.fromEntries(
      Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [
        k.toLowerCase(),
        v,
      ]),
    );
    calls.push({
      method,
      url,
      headers,
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    const route = routes.find(
      (candidate) =>
        (candidate.method ?? 'GET') === method &&
        (typeof candidate.url === 'string' ? candidate.url === url : candidate.url.test(url)),
    );
    if (route === undefined) {
      return new Response(JSON.stringify({ message: `no fake route for ${method} ${url}` }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    }
    const status = route.status ?? 200;
    // Response forbids a body on 204/205/304.
    const nullBody = status === 204 || status === 205 || status === 304;
    return new Response(nullBody ? null : JSON.stringify(route.body ?? {}), {
      status,
      headers: {
        'content-type': 'application/json',
        ...(route.headers ?? {}),
      },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Deterministic fetch with zero backoff for retry tests. */
export function fastFakeFetch(routes: FakeRoute[]): {
  fetch: FetchLike;
  calls: RecordedRequest[];
} {
  return makeFakeFetch(routes);
}
