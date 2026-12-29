'use client';

import { io, type Socket } from 'socket.io-client';

export const REALTIME_NAMESPACE = '/realtime';

let socket: Socket | null = null;
let authInFlight: Promise<boolean> | null = null;
let reauthAttempts = 0;

export function getSocketUrl(): string {
  const configured = process.env['NEXT_PUBLIC_SOCKET_URL'];
  if (configured && configured.trim()) return configured.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

async function requestToken(): Promise<string> {
  let res = await fetch('/api/realtime/token', {
    credentials: 'same-origin',
    cache: 'no-store',
  });

  // The access cookie may have expired while the page sat idle; refresh once.
  if (res.status === 401) {
    const refresh = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!refresh.ok) throw new Error('SESSION_EXPIRED');
    res = await fetch('/api/realtime/token', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
  }

  if (!res.ok) throw new Error('TOKEN_UNAVAILABLE');
  const json = (await res.json()) as { data?: { token?: string } };
  const token = json.data?.token;
  if (!token) throw new Error('TOKEN_UNAVAILABLE');
  return token;
}

async function authenticate(target: Socket): Promise<boolean> {
  if (authInFlight) return authInFlight;
  authInFlight = (async () => {
    try {
      const token = await requestToken();
      target.auth = { token };
      return true;
    } catch {
      return false;
    } finally {
      authInFlight = null;
    }
  })();
  return authInFlight;
}

function createSocket(): Socket {
  const instance = io(`${getSocketUrl()}${REALTIME_NAMESPACE}`, {
    transports: ['websocket', 'polling'],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    auth: { token: '' },
  });

  instance.on('connect', () => {
    reauthAttempts = 0;
  });

  instance.on('disconnect', (reason) => {
    // On a server-initiated disconnect the token may have expired mid-session. Fetch a fresh
    // token and reconnect once or twice; give up (polling fallback still works) after that.
    if (reason !== 'io server disconnect' || socket !== instance) return;
    if (reauthAttempts >= 2) {
      disconnectSocket();
      return;
    }
    reauthAttempts += 1;
    void authenticate(instance).then((ok) => {
      if (socket !== instance) return;
      if (ok) instance.connect();
      else disconnectSocket();
    });
  });

  return instance;
}

export function getSocket(): Socket {
  if (!socket) socket = createSocket();
  return socket;
}

/** Fetches a handshake token (in memory only) and opens the connection. */
export async function connectSocket(): Promise<Socket | null> {
  if (typeof window === 'undefined') return null;
  const instance = getSocket();
  if (instance.connected) return instance;
  const ok = await authenticate(instance);
  if (!ok) {
    disconnectSocket();
    return null;
  }
  if (socket === instance) {
    reauthAttempts = 0;
    instance.connect();
  }
  return instance;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  reauthAttempts = 0;
}
