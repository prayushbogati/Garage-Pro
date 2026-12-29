export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import {
  setSessionCookies,
  clearSessionCookies,
  COOKIE_REFRESH_TOKEN,
  type SessionTokens,
} from '@/lib/auth/cookies';

export async function POST(request: NextRequest) {
  let bodyRefreshToken: string | undefined;
  try {
    const body = (await request.json()) as { refreshToken?: string };
    bodyRefreshToken = body.refreshToken;
  } catch {
    bodyRefreshToken = undefined;
  }

  const refreshToken = request.cookies.get(COOKIE_REFRESH_TOKEN)?.value ?? bodyRefreshToken;
  if (!refreshToken) {
    return NextResponse.json(
      { error: { code: 'REFRESH_TOKEN_INVALID', message: 'No refresh token' } },
      { status: 401 }
    );
  }

  try {
    const backendRes = await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    const json = (await backendRes.json()) as {
      data?: SessionTokens;
      error?: { code?: string; message?: string };
    };
    const tokens = json.data;

    if (!backendRes.ok || !tokens?.accessToken || !tokens.refreshToken) {
      const response = NextResponse.json(
        {
          error: json.error ?? {
            code: 'REFRESH_TOKEN_INVALID',
            message: 'Refresh failed',
          },
        },
        { status: backendRes.ok ? 502 : backendRes.status }
      );
      clearSessionCookies(response);
      return response;
    }

    const response = NextResponse.json({ data: { refreshed: true } });
    setSessionCookies(response, tokens);
    return response;
  } catch {
    return NextResponse.json(
      { error: { code: 'REFRESH_TOKEN_INVALID', message: 'Refresh request failed' } },
      { status: 502 }
    );
  }
}
