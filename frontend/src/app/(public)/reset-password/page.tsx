'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/shared/auth-shell';
import { PasswordSetupForm } from '@/features/auth/components/password-setup-form';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  return (
    <PasswordSetupForm
      token={token}
      title="Reset Password"
      subtitle="Choose a new password for your Garage Pro account."
      submitLabel="Reset Password"
      pendingLabel="Updating..."
      tokenInvalidMessage="This reset link is invalid or has expired. Please request a new one."
      invalidTitle="Invalid Reset Link"
      invalidDescription="This password reset link is missing or has expired. Request a new link to continue."
      invalidActionHref="/forgot-password"
      invalidActionLabel="Request New Link"
      successTitle="Password Updated"
      successDescription="Your password has been reset. You can now log in with your new password."
      supportLink={{ href: '/forgot-password', label: 'Request a new link' }}
    />
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-muted-foreground">
            Loading reset link...
          </div>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
