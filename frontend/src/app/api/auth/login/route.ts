export const runtime = 'nodejs';

import { NextResponse, type NextRequest } from 'next/server';
import { setSessionCookies, type SessionTokens } from '@/lib/auth/cookies';

interface BackendMe {
  id: string;
  code: string;
  role: 'CUSTOMER' | 'MECHANIC' | 'ADMIN';
  status: string;
  fullName: string;
  email: string;
  phone: string | null;
  profileComplete: boolean;
  customer: { id: string; code: string } | null;
  mechanic: { id: string; code: string } | null;
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    email?: string;
    password?: string;
    rememberMe?: boolean;
  };
  const { email, password, rememberMe } = body;

  if (!email || !password) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_FAILED', message: 'Email and password are required' } },
      { status: 422 }
    );
  }

  try {
    const backendRes = await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, rememberMe }),
    });

    const data = (await backendRes.json()) as {
      data?: SessionTokens;
      error?: { code?: string; message?: string };
    };

    if (!backendRes.ok) {
      return NextResponse.json(
        { error: data.error ?? { code: 'INVALID_CREDENTIALS', message: 'Login failed' } },
        { status: backendRes.status }
      );
    }

    const tokens = data.data;
    if (!tokens?.accessToken || !tokens.refreshToken) {
      return NextResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Malformed login response' } },
        { status: 502 }
      );
    }

    // Fetch the signed-in user so the browser receives the profile (never the tokens).
    const meRes = await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });

    if (!meRes.ok) {
      return NextResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Unable to load signed-in user' } },
        { status: 502 }
      );
    }

    const meJson = (await meRes.json()) as { data?: BackendMe };
    if (!meJson.data) {
      return NextResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Malformed session response' } },
        { status: 502 }
      );
    }

    const response = NextResponse.json({ data: meJson.data });
    setSessionCookies(response, tokens, { rememberMe: Boolean(rememberMe) });
    return response;
  } catch {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Login request failed' } },
      { status: 502 }
    );
  }
}
