import { NextResponse, type NextRequest } from 'next/server';
import { decodeJwtPayload } from '@/lib/auth/session';

const PUBLIC_PATHS = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/set-password',
  '/complete-profile',
  '/_ui',
  'manifest.json',
  '/offline.html',
  '/sw.js',
];

const PORTAL_BY_ROLE: Record<string, string> = {
  CUSTOMER: '/customer',
  MECHANIC: '/mechanic',
  ADMIN: '/admin',
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public paths are always accessible
  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get('gp_at')?.value;
  if (!token) {
    const url = new URL('/login', request.url);
    return NextResponse.redirect(url);
  }

  // Decode JWT payload for routing convenience (backend is the real authority)
  const payload = decodeJwtPayload<{ role?: string }>(token);
  const role = payload?.role;
  const expectedPortal = role ? PORTAL_BY_ROLE[role] : undefined;

  if (expectedPortal) {
    const isOnCorrectPortal =
      pathname.startsWith(`${expectedPortal}/`) || pathname === expectedPortal;
    const isOnAnyPortal = Object.values(PORTAL_BY_ROLE).some(
      (portal) => pathname.startsWith(`${portal}/`) || pathname === portal
    );

    // User is on a portal but not their own → redirect to their portal
    if (isOnAnyPortal && !isOnCorrectPortal) {
      const url = new URL(expectedPortal, request.url);
      return NextResponse.redirect(url);
    }

    // User is authenticated but on root or a non-portal page → redirect to their portal
    if (!isOnAnyPortal) {
      const url = new URL(expectedPortal, request.url);
      return NextResponse.redirect(url);
    }
  } else if (pathname === '/') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|manifest.json|offline.html|_next/image|favicon.ico|images/).*)'],
};
