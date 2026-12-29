'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Link2Off } from 'lucide-react';
import { AuthAlert } from '@/components/shared/auth-alert';
import { PasswordInput } from '@/components/shared/password-input';
import { useResetPassword } from '@/features/auth/api/use-auth-requests';
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from '@/features/auth/schemas/auth-schemas';
import { getErrorMessage } from '@/lib/api/errors';

const LABEL_CLASS =
  'mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/80';

export interface PasswordSetupFormProps {
  /** Reset or invite token from the URL (`?token=`). Empty means missing/invalid link. */
  token: string;
  title: string;
  subtitle: string;
  submitLabel: string;
  pendingLabel: string;
  tokenInvalidMessage: string;
  invalidTitle: string;
  invalidDescription: string;
  invalidActionHref: string;
  invalidActionLabel: string;
  successTitle: string;
  successDescription: string;
  /** Extra link shown under the form (e.g. "Request a new link"). */
  supportLink?: { href: string; label: string };
}

/**
 * Shared UI for the no-design auth gaps `/reset-password` and `/set-password`.
 * Both submit `{ token, newPassword }` to the existing BFF reset-password route,
 * which accepts both password-reset tokens and invite tokens.
 */
export function PasswordSetupForm({
  token,
  title,
  subtitle,
  submitLabel,
  pendingLabel,
  tokenInvalidMessage,
  invalidTitle,
  invalidDescription,
  invalidActionHref,
  invalidActionLabel,
  successTitle,
  successDescription,
  supportLink,
}: PasswordSetupFormProps) {
  const { submit, pending } = useResetPassword();
  const [done, setDone] = React.useState(false);
  const [bannerError, setBannerError] = React.useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  if (!token) {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-warning-soft text-warning-soft-foreground">
          <Link2Off className="h-8 w-8" strokeWidth={1.75} />
        </span>
        <h2 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">
          {invalidTitle}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          {invalidDescription}
        </p>
        <Link
          href={invalidActionHref}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-brand-auth px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-auth/90"
        >
          {invalidActionLabel}
        </Link>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground">
          <CheckCircle2 className="h-8 w-8" strokeWidth={1.75} />
        </span>
        <h2 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">
          {successTitle}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
          {successDescription}
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-brand-auth px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-auth/90"
        >
          Back to Login
        </Link>
      </div>
    );
  }

  async function onSubmit(values: ResetPasswordValues) {
    setBannerError('');
    const result = await submit({ token, newPassword: values.newPassword });

    if (!result.ok) {
      const code = result.error?.code ?? '';
      if (code === 'TOKEN_INVALID') {
        setBannerError(tokenInvalidMessage);
        return;
      }
      setBannerError(getErrorMessage(code, result.error?.message ?? 'Unable to update password'));
      return;
    }

    setDone(true);
  }

  return (
    <>
      <h2 className="text-[30px] font-bold leading-tight tracking-[-0.02em] text-foreground">
        {title}
      </h2>
      <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{subtitle}</p>

      {bannerError && (
        <AuthAlert tone="error" className="mt-5">
          {bannerError}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="newPassword" className={LABEL_CLASS}>
            New Password <span className="text-primary">*</span>
          </label>
          <PasswordInput
            id="newPassword"
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            {...register('newPassword')}
          />
          {errors.newPassword ? (
            <p className="mt-1.5 text-xs text-destructive">{errors.newPassword.message}</p>
          ) : (
            <p className="mt-1.5 text-xs text-muted-foreground">Use at least 8 characters.</p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className={LABEL_CLASS}>
            Confirm Password <span className="text-primary">*</span>
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat password"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="mt-1.5 text-xs text-destructive">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending}
          className={`h-12 w-full rounded-lg text-[16px] font-semibold text-primary-foreground shadow-sm transition-colors ${
            pending ? 'cursor-not-allowed bg-brand-auth/60' : 'bg-brand-auth hover:bg-brand-auth/90'
          }`}
        >
          {pending ? pendingLabel : submitLabel}
        </button>
      </form>

      <div className="mt-7 flex flex-col items-center gap-1.5 text-center text-sm text-muted-foreground">
        {supportLink && (
          <Link href={supportLink.href} className="font-semibold text-primary hover:underline">
            {supportLink.label}
          </Link>
        )}
        <span>
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Back to Login
          </Link>
        </span>
      </div>
    </>
  );
}
