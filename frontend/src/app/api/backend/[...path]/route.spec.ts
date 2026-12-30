// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

describe('backend BFF proxy', () => {
  const originalBaseUrl = process.env['API_BASE_URL'];
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env['API_BASE_URL'] = 'http://backend.test';
    fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ data: [], meta: {} }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalBaseUrl === undefined) {
      delete process.env['API_BASE_URL'];
    } else {
      process.env['API_BASE_URL'] = originalBaseUrl;
    }
  });

  it('forwards query parameters to the backend', async () => {
    const request = new NextRequest(
      'http://localhost:3001/api/backend/catalog?page=1&limit=100&type=SERVICE&search=brake'
    );

    const response = await GET(request, {
      params: Promise.resolve({ path: ['catalog'] }),
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://backend.test/api/v1/catalog?page=1&limit=100&type=SERVICE&search=brake'
    );
  });

  it('omits the query string when the request has none', async () => {
    const request = new NextRequest('http://localhost:3001/api/backend/auth/me');

    await GET(request, {
      params: Promise.resolve({ path: ['auth', 'me'] }),
    });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://backend.test/api/v1/auth/me');
  });
});
