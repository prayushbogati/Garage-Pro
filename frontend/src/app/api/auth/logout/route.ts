export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookies, COOKIE_REFRESH_TOKEN } from '@/lib/auth/cookies';

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(COOKIE_REFRESH_TOKEN)?.value;

  if (refreshToken) {
    try {
      await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${request.cookies.get('gp_at')?.value ?? ''}`,
        },
        body: JSON.stringify({ refreshToken }),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // Best-effort server-side revocation; cookies are still cleared below.
    }
  }

  const response = NextResponse.json({ data: { revoked: true } });
  clearSessionCookies(response);
  return response;
}
