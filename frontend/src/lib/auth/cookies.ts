import type { NextResponse } from 'next/server';

export const COOKIE_ACCESS_TOKEN = 'gp_at';
export const COOKIE_REFRESH_TOKEN = 'gp_rt';

export const ACCESS_COOKIE_MAX_AGE = 900; // 15 min, matches backend JWT_ACCESS_TTL_SECONDS
export const REFRESH_COOKIE_MAX_AGE = 604800; // 7 days, matches backend JWT_REFRESH_TTL_SECONDS
export const REMEMBER_REFRESH_COOKIE_MAX_AGE = 2592000; // 30 days, matches backend JWT_REMEMBER_TTL_SECONDS

export interface SetCookieOptions {
  name: string;
  value: string;
  path?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'lax' | 'strict' | 'none';
  maxAge?: number;
  expires?: Date;
}

export function buildSetCookie(options: SetCookieOptions): string {
  const {
    name,
    value,
    path = '/',
    httpOnly = true,
    secure = false,
    sameSite = 'lax',
    maxAge,
    expires,
  } = options;
  const parts = [`${name}=${value}`, `Path=${path}`];
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  if (sameSite) parts.push(`SameSite=${sameSite}`);
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  if (expires) parts.push(`Expires=${expires.toUTCString()}`);
  return parts.join('; ');
}

export function clearSetCookie(name: string, path = '/'): string {
  return buildSetCookie({
    name,
    value: '',
    path,
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    maxAge: 0,
  });
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
}

function cookieSecurity() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
  };
}

/**
 * Sets both session cookies on a route-handler response.
 * Uses `response.cookies.set` (which preserves previously set cookies) instead of
 * `headers.set('Set-Cookie', ...)`, which overwrites any earlier Set-Cookie header.
 */
export function setSessionCookies(
  response: NextResponse,
  tokens: SessionTokens,
  options: { rememberMe?: boolean; refreshMaxAge?: number } = {}
): void {
  const refreshMaxAge =
    options.refreshMaxAge ??
    (options.rememberMe ? REMEMBER_REFRESH_COOKIE_MAX_AGE : REFRESH_COOKIE_MAX_AGE);

  response.cookies.set({
    name: COOKIE_ACCESS_TOKEN,
    value: tokens.accessToken,
    path: '/',
    ...cookieSecurity(),
    maxAge: tokens.expiresIn ?? ACCESS_COOKIE_MAX_AGE,
  });

  response.cookies.set({
    name: COOKIE_REFRESH_TOKEN,
    value: tokens.refreshToken,
    path: '/api',
    ...cookieSecurity(),
    maxAge: refreshMaxAge,
  });
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set({
    name: COOKIE_ACCESS_TOKEN,
    value: '',
    path: '/',
    ...cookieSecurity(),
    maxAge: 0,
  });

  response.cookies.set({
    name: COOKIE_REFRESH_TOKEN,
    value: '',
    path: '/api',
    ...cookieSecurity(),
    maxAge: 0,
  });
}
