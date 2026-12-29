import { describe, it, expect } from 'vitest';
import { decodeJwtPayload } from '@/lib/auth/session';

function makeToken(payload: Record<string, unknown>): string {
  const base64url = Buffer.from(JSON.stringify(payload))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${base64url}.sig`;
}

describe('decodeJwtPayload', () => {
  it('decodes a base64url JWT payload', () => {
    const payload = decodeJwtPayload<{ role: string; sub: string }>(
      makeToken({ sub: 'user-1', role: 'ADMIN' })
    );

    expect(payload).toEqual({ sub: 'user-1', role: 'ADMIN' });
  });

  it('handles UTF-8 payload values', () => {
    const payload = decodeJwtPayload<{ fullName: string }>(makeToken({ fullName: 'राम बहादुर' }));

    expect(payload?.fullName).toBe('राम बहादुर');
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(decodeJwtPayload('a.%%%.c')).toBeNull();
  });
});
