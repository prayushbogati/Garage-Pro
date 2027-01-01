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

const portalByRole: Record<string, string> = {
  CUSTOMER: '/customer',
  MECHANIC: '/mechanic',
  ADMIN: '/admin',
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const providerUserId = searchParams.get('providerUserId') ?? 'facebook-unavailable';
  const email = searchParams.get('email') ?? '';
  const fullName = searchParams.get('fullName') ?? 'Facebook Customer';
  const phone = searchParams.get('phone') ?? undefined;

  try {
    // Exchange via the backend OAuth callback (server-to-server).
    const backendRes = await fetch(
      `${process.env['API_BASE_URL']}/api/v1/auth/facebook/callback?providerUserId=${encodeURIComponent(providerUserId)}&email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(fullName)}${
        phone ? `&phone=${encodeURIComponent(phone)}` : ''
      }`,
      { method: 'GET', cache: 'no-store' }
    );

    const data = (await backendRes.json()) as {
      data?: SessionTokens;
      error?: { code?: string; message?: string };
    };

    if (!backendRes.ok || !data.data?.accessToken || !data.data.refreshToken) {
      return NextResponse.redirect(new URL('/login?error=social_login_failed', request.url));
    }

    const tokens = data.data;

    // Fetch the signed-in user so we can redirect to the correct portal.
    const meRes = await fetch(`${process.env['API_BASE_URL']}/api/v1/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
      cache: 'no-store',
    });

    let role = 'CUSTOMER';
    if (meRes.ok) {
      const meJson = (await meRes.json()) as { data?: BackendMe };
      if (meJson.data?.role) {
        role = meJson.data.role;
      }
    }

    const response = NextResponse.redirect(new URL(portalByRole[role] ?? '/customer', request.url));
    setSessionCookies(response, tokens);
    return response;
  } catch {
    return NextResponse.redirect(new URL('/login?error=social_login_failed', request.url));
  }
}
