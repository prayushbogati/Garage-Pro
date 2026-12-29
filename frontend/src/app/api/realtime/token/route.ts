export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_ACCESS_TOKEN } from '@/lib/auth/cookies';

function decodeJwtExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as {
      exp?: unknown;
    };
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

/**
 * Socket.IO handshake token for the browser client.
 *
 * The backend gateway verifies a bearer JWT passed via `handshake.auth.token` and does not
 * accept cookies, while our session cookies are httpOnly. This route reads the access cookie
 * server-side and returns it for the in-memory socket handshake only (never persisted by the
 * client). Expired access tokens return 401 TOKEN_EXPIRED so the client refreshes once.
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(COOKIE_ACCESS_TOKEN)?.value;

  if (!token) {
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'No session' } },
      { status: 401 }
    );
  }

  const exp = decodeJwtExp(token);
  if (exp !== null && exp * 1000 <= Date.now()) {
    return NextResponse.json(
      { error: { code: 'TOKEN_EXPIRED', message: 'Session expired' } },
      { status: 401 }
    );
  }

  return NextResponse.json(
    { data: { token } },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
