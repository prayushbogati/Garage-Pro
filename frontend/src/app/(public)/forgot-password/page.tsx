'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { AuthShell } from '@/components/shared/auth-shell';
import { AuthAlert } from '@/components/shared/auth-alert';
import { useForgotPassword } from '@/features/auth/api/use-auth-requests';
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from '@/features/auth/schemas/auth-schemas';
import { getErrorMessage } from '@/lib/api/errors';

const LABEL_CLASS =
  'mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/80';
const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15';

export default function ForgotPasswordPage() {
  const { submit, pending } = useForgotPassword();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    setBannerError('');
    const email = values.email.trim().toLowerCase();
    const result = await submit({ email });

    if (!result.ok) {
      setBannerError(
        getErrorMessage(result.error?.code ?? '', result.error?.message ?? 'Request failed')
      );
      return;
    }

    setSentTo(email);
  }

  return (
    <AuthShell>
      {sentTo ? (
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground">
            <MailCheck className="h-8 w-8" strokeWidth={1.75} />
          </span>
          <h2 className="mt-5 text-[28px] font-bold leading-tight tracking-[-0.02em] text-foreground">
            Check Your Email
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
            If an account exists for <span className="font-medium text-foreground">{sentTo}</span>,
            we&apos;ve sent a link to reset your password. The link expires after a short time.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-brand-auth px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-auth/90"
          >
            Back to Login
          </Link>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="mt-4 text-[13px] font-semibold text-primary hover:underline"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <h2 className="text-[30px] font-bold leading-tight tracking-[-0.02em] text-foreground">
            Forgot Password
          </h2>
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
            Enter your email address and we&apos;ll send you a link to reset your password.
          </p>

          {bannerError && (
            <AuthAlert tone="error" className="mt-5">
              {bannerError}
            </AuthAlert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className={LABEL_CLASS}>
                Email Address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={INPUT_CLASS}
                {...register('email')}
              />
              {errors.email && (
                <p className="mt-1.5 text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={pending}
              className={`h-12 w-full rounded-lg text-[16px] font-semibold text-primary-foreground shadow-sm transition-colors ${
                pending
                  ? 'cursor-not-allowed bg-brand-auth/60'
                  : 'bg-brand-auth hover:bg-brand-auth/90'
              }`}
            >
              {pending ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-muted-foreground">
            Remembered your password?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Log In
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
