export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import {
  setSessionCookies,
  clearSessionCookies,
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
} from '@/lib/auth/cookies';

// Single-flight refresh deduplication: in-flight refresh promises keyed by refresh token.
// Multiple concurrent requests sharing the same expired access token will wait for the
// same refresh promise. This is process-local; across server instances each instance
// tracks independently (per AGENTS.md §5 limitation).
const refreshPromises = new Map<
  string,
  Promise<{ accessToken: string; refreshToken: string } | null>
>();

async function refreshSession(
  refreshToken: string
): Promise<{ accessToken: string; refreshToken: string } | null> {
  const existing = refreshPromises.get(refreshToken);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      const backendRes = await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!backendRes.ok) {
        return null;
      }

      const json = (await backendRes.json()) as {
        data?: { accessToken?: string; refreshToken?: string };
      };
      const { accessToken, refreshToken: newRefreshToken } = json.data ?? {};

      if (!accessToken || !newRefreshToken) {
        return null;
      }

      return { accessToken, refreshToken: newRefreshToken };
    } finally {
      refreshPromises.delete(refreshToken);
    }
  })();

  refreshPromises.set(refreshToken, promise);
  return promise;
}

function buildProxyResponse(
  data: unknown,
  status: number,
  accessToken?: string,
  refreshToken?: string
): NextResponse {
  const response = NextResponse.json(data, { status });

  if (accessToken && refreshToken) {
    setSessionCookies(response, { accessToken, refreshToken });
  }

  return response;
}

async function proxyRequest(request: NextRequest, path: string): Promise<NextResponse> {
  const accessToken = request.cookies.get(COOKIE_ACCESS_TOKEN)?.value;
  const refreshToken = request.cookies.get(COOKIE_REFRESH_TOKEN)?.value;

  const backendUrl = `${process.env['API_BASE_URL']}/api/v1/${path}${request.nextUrl.search}`;

  const headers: Record<string, string> = {
    'Content-Type': request.headers.get('content-type') ?? 'application/json',
  };

  // Forward Idempotency-Key and X-Request-Id if present (per AGENTS.md §7)
  const idempotencyKey = request.headers.get('idempotency-key');
  const requestId = request.headers.get('x-request-id');
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  if (requestId) headers['X-Request-Id'] = requestId;

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const init: RequestInit = {
    method: request.method,
    headers,
  };

  // Forward body for non-GET/HEAD requests, including multipart uploads
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('multipart/form-data')) {
      init.body = request.formData ? await request.formData() : undefined;
      // Delete Content-Type so the browser sets the boundary for multipart
      delete headers['Content-Type'];
    } else {
      init.body = await request.text();
    }
  }

  // First attempt
  let backendRes = await fetch(backendUrl, init);

  // Handle 401 TOKEN_EXPIRED: refresh once and retry
  if (backendRes.status === 401 && refreshToken) {
    let body: { error?: { code?: string; message?: string } };
    try {
      body = await backendRes.json();
    } catch {
      body = {};
    }
    const errorCode = body.error?.code;

    if (errorCode === 'TOKEN_EXPIRED') {
      const refreshed = await refreshSession(refreshToken);

      if (!refreshed) {
        // Refresh failed: clear session cookies
        const response = NextResponse.json(
          {
            error: {
              code: 'REFRESH_TOKEN_INVALID',
              message: 'Session expired. Please sign in again.',
            },
          },
          { status: 401 }
        );
        clearSessionCookies(response);
        return response;
      }

      // Retry original request with new access token
      const retryHeaders: Record<string, string> = {
        'Content-Type': request.headers.get('content-type') ?? 'application/json',
        Authorization: `Bearer ${refreshed.accessToken}`,
      };
      if (idempotencyKey) retryHeaders['Idempotency-Key'] = idempotencyKey;
      if (requestId) retryHeaders['X-Request-Id'] = requestId;

      const retryInit: RequestInit = {
        method: request.method,
        headers: retryHeaders,
      };

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        const contentType = request.headers.get('content-type') ?? '';
        if (contentType.includes('multipart/form-data')) {
          retryInit.body = request.formData ? await request.formData() : undefined;
          delete retryHeaders['Content-Type'];
        } else {
          retryInit.body = await request.text();
        }
      }

      backendRes = await fetch(backendUrl, retryInit);

      // Return retried response with updated cookies
      const data = await backendRes.json();
      return buildProxyResponse(
        data,
        backendRes.status,
        refreshed.accessToken,
        refreshed.refreshToken
      );
    }

    // Other 401 codes (INVALID_CREDENTIALS, etc.) — return as-is
    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  }

  // Handle 403 PROFILE_INCOMPLETE — client should redirect to /complete-profile
  if (backendRes.status === 403) {
    let body: { error?: { code?: string; message?: string } };
    try {
      body = await backendRes.json();
    } catch {
      body = {};
    }
    if (body.error?.code === 'PROFILE_INCOMPLETE') {
      return NextResponse.json(
        {
          error: {
            code: 'PROFILE_INCOMPLETE',
            message: 'Profile incomplete. Please complete your profile.',
          },
        },
        { status: 403 }
      );
    }
    // ACCOUNT_SUSPENDED / ACCOUNT_REJECTED / FORBIDDEN — return as-is
    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  }

  const data = await backendRes.json();
  return NextResponse.json(data, { status: backendRes.status });
}

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

async function pathFrom(context: RouteContext): Promise<string> {
  const { path } = await context.params;
  return path.join('/');
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, await pathFrom(context));
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, await pathFrom(context));
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, await pathFrom(context));
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, await pathFrom(context));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, await pathFrom(context));
}
