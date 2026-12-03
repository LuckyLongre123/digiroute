import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type FetchListener = (event: MockFetchEvent) => void;

interface MockRequest {
  url: string;
  method: string;
  mode?: string;
  destination?: string;
}

interface MockFetchEvent {
  request: MockRequest;
  respondWith: (responsePromise: Promise<Response> | Response) => void;
}

function createSwHarness(options?: {
  origin?: string;
  fetchImpl?: (request: MockRequest) => Promise<Response>;
  cacheMatchImpl?: (request: MockRequest | string) => Promise<Response | undefined>;
}) {
  const swSource = readFileSync(
    resolve(process.cwd(), 'public/sw.js'),
    'utf-8'
  );
  const listeners = new Map<string, (event: unknown) => void>();
  let fetchCalls = 0;

  const mockSelf = {
    location: {
      origin: options?.origin ?? 'https://digiroute.antideploy.com',
    },
    addEventListener(type: string, listener: (event: unknown) => void) {
      listeners.set(type, listener);
    },
    skipWaiting: async () => {},
    clients: {
      claim: async () => {},
    },
  };

  const mockCache = {
    addAll: async () => {},
    put: async () => {},
  };

  const mockCaches = {
    open: async () => mockCache,
    match: async (request: MockRequest | string) => {
      if (options?.cacheMatchImpl) {
        return options.cacheMatchImpl(request);
      }
      return undefined;
    },
    keys: async () => [],
    delete: async () => true,
  };

  const mockFetch = async (request: MockRequest): Promise<Response> => {
    fetchCalls++;
    if (options?.fetchImpl) {
      return options.fetchImpl(request);
    }
    return new Response('ok', { status: 200 });
  };

  const runner = new Function(
    'self',
    'caches',
    'fetch',
    'Response',
    'URL',
    swSource
  );
  runner(mockSelf, mockCaches, mockFetch, Response, URL);

  const fetchListener = listeners.get('fetch') as FetchListener | undefined;
  if (!fetchListener) {
    throw new Error('Service worker did not register a fetch listener');
  }

  function dispatchFetch(request: MockRequest): {
    responded: boolean;
    responsePromise: Promise<Response> | null;
    getFetchCalls: () => number;
  } {
    let responded = false;
    let responsePromise: Promise<Response> | null = null;

    const event: MockFetchEvent = {
      request,
      respondWith(promiseOrResponse) {
        responded = true;
        responsePromise = Promise.resolve(promiseOrResponse);
      },
    };

    fetchListener!(event);

    return {
      responded,
      responsePromise,
      getFetchCalls: () => fetchCalls,
    };
  }

  return { dispatchFetch, getFetchCalls: () => fetchCalls };
}

describe('public/sw.js fetch handler', () => {
  it('bypasses cross-origin GET requests without calling event.respondWith or fetch', () => {
    const harness = createSwHarness();

    const mappls = harness.dispatchFetch({
      url: 'https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=abc',
      method: 'GET',
      destination: 'script',
    });
    expect(mappls.responded).toBe(false);
    expect(harness.getFetchCalls()).toBe(0);

    const cloudflare = harness.dispatchFetch({
      url: 'https://static.cloudflareinsights.com/beacon.min.js',
      method: 'GET',
      destination: 'script',
    });
    expect(cloudflare.responded).toBe(false);
    expect(harness.getFetchCalls()).toBe(0);
  });

  it('ignores non-HTTP(S), malformed URLs, non-GET, and bypassed internal paths without throwing', () => {
    const harness = createSwHarness();

    const extensionReq = harness.dispatchFetch({
      url: 'chrome-extension://ext-id/content.js',
      method: 'GET',
      destination: 'script',
    });
    expect(extensionReq.responded).toBe(false);

    const malformedReq = harness.dispatchFetch({
      url: 'not a valid url',
      method: 'GET',
    });
    expect(malformedReq.responded).toBe(false);

    const postReq = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/dashboard',
      method: 'POST',
    });
    expect(postReq.responded).toBe(false);

    const apiReq = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/api/health',
      method: 'GET',
    });
    expect(apiReq.responded).toBe(false);
    expect(harness.getFetchCalls()).toBe(0);
  });

  it('resolves same-origin static asset cache miss + network failure to a 503 Response, never undefined', async () => {
    const harness = createSwHarness({
      cacheMatchImpl: async () => undefined,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    const result = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/_next/static/chunks/app.js',
      method: 'GET',
      destination: 'script',
    });

    expect(result.responded).toBe(true);
    const response = await result.responsePromise;
    expect(response instanceof Response).toBe(true);
    expect(response?.status).toBe(503);
  });

  it('resolves same-origin default fetch failure + cache miss to a 503 Response, never undefined', async () => {
    const harness = createSwHarness({
      cacheMatchImpl: async () => undefined,
      fetchImpl: async () => {
        throw new TypeError('Network error');
      },
    });

    const result = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/data.json',
      method: 'GET',
    });

    expect(result.responded).toBe(true);
    const response = await result.responsePromise;
    expect(response instanceof Response).toBe(true);
    expect(response?.status).toBe(503);
  });

  it('returns cached Response immediately for static asset cache hits even when background refresh rejects', async () => {
    const cached = new Response('console.log("cached");', {
      status: 200,
      headers: { 'Content-Type': 'application/javascript' },
    });

    const harness = createSwHarness({
      cacheMatchImpl: async () => cached,
      fetchImpl: async () => {
        throw new TypeError('Offline');
      },
    });

    const result = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/_next/static/chunks/app.js',
      method: 'GET',
      destination: 'script',
    });

    expect(result.responded).toBe(true);
    const response = await result.responsePromise;
    expect(response).toBe(cached);
    expect(await response?.text()).toBe('console.log("cached");');
  });

  it('resolves same-origin navigation failure with cache miss/error to a valid HTML Response', async () => {
    const harness = createSwHarness({
      cacheMatchImpl: async () => {
        throw new Error('Cache storage unavailable');
      },
      fetchImpl: async () => {
        throw new TypeError('Offline');
      },
    });

    const result = harness.dispatchFetch({
      url: 'https://digiroute.antideploy.com/a/demo',
      method: 'GET',
      mode: 'navigate',
      destination: 'document',
    });

    expect(result.responded).toBe(true);
    const response = await result.responsePromise;
    expect(response instanceof Response).toBe(true);
    expect(response?.headers.get('content-type')).toContain('text/html');
  });
});
