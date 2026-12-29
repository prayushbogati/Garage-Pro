'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';
import { AuthAlert, type AuthAlertTone } from '@/components/shared/auth-alert';
import { PasswordInput } from '@/components/shared/password-input';
import { GoogleIcon, FacebookIcon } from '@/components/shared/social-icons';
import { getErrorMessage } from '@/lib/api/errors';

const LABEL_CLASS =
  'mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/80';
const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15';

const WARNING_CODES = new Set(['ACCOUNT_PENDING_APPROVAL']);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const data = (await res.json()) as {
        data?: { role?: string; profileComplete?: boolean };
        error?: { code?: string; message?: string };
      };

      if (!res.ok) {
        const code = data.error?.code ?? 'INVALID_CREDENTIALS';
        setError({
          code,
          message: getErrorMessage(code, data.error?.message ?? 'Login failed'),
        });
        setLoading(false);
        return;
      }

      if (data.data?.profileComplete === false) {
        router.replace('/complete-profile');
        return;
      }

      const portalByRole: Record<string, string> = {
        CUSTOMER: '/customer',
        MECHANIC: '/mechanic',
        ADMIN: '/admin',
      };
      router.replace(portalByRole[data.data?.role ?? ''] ?? '/customer');
      router.refresh();
    } catch {
      setError({
        code: 'NETWORK_ERROR',
        message: 'Login request failed. Please try again.',
      });
      setLoading(false);
    }
  }

  const errorTone: AuthAlertTone = error && WARNING_CODES.has(error.code) ? 'warning' : 'error';

  return (
    <AuthShell>
      <h2 className="text-[30px] font-bold leading-tight tracking-[-0.02em] text-foreground">
        Login
      </h2>
      <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
        Log in to your garage account to access workshop operations.
      </p>

      {error && (
        <AuthAlert tone={errorTone} className="mt-5">
          {error.message}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
        <div>
          <label htmlFor="email" className={LABEL_CLASS}>
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
            placeholder="Enter your email"
          />
        </div>

        <div>
          <label htmlFor="password" className={LABEL_CLASS}>
            Password
          </label>
          <PasswordInput
            id="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-[17px] w-[17px] rounded-[5px] border-input accent-primary"
            />
            Remember me
          </label>
          <Link
            href="/forgot-password"
            className="text-[13px] font-semibold text-primary hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`h-12 w-full rounded-lg text-[16px] font-semibold text-primary-foreground shadow-sm transition-colors ${
            loading ? 'cursor-not-allowed bg-brand-auth/60' : 'bg-brand-auth hover:bg-brand-auth/90'
          }`}
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>

      <div className="my-7 flex items-center gap-4">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Or
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="space-y-3">
        <button
          type="button"
          className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-input bg-background text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <GoogleIcon />
          Log in with Google
        </button>
        <button
          type="button"
          className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-input bg-background text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        >
          <FacebookIcon />
          Log in with Facebook
        </button>
      </div>

      <p className="mt-7 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link href="/signup" className="font-semibold text-primary hover:underline">
          Sign Up
        </Link>
      </p>
    </AuthShell>
  );
}
