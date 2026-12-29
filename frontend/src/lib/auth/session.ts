export interface SessionUser {
  id: string;
  code: string;
  role: 'CUSTOMER' | 'MECHANIC' | 'ADMIN';
  status: string;
  fullName: string;
  email: string;
  phone?: string | null;
  profileComplete: boolean;
}

export function decodeJwtPayload<T = Record<string, unknown>>(token: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    // `atob` + `TextDecoder` work in the Edge middleware runtime (no Node `Buffer`).
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
