'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/shared/auth-shell';
import { PasswordSetupForm } from '@/features/auth/components/password-setup-form';

function SetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  return (
    <PasswordSetupForm
      token={token}
      title="Set Your Password"
      subtitle="Create a password to activate your Garage Pro staff account."
      submitLabel="Set Password"
      pendingLabel="Saving..."
      tokenInvalidMessage="This invite link is invalid or has expired. Please ask your administrator for a new invite."
      invalidTitle="Invalid Invite Link"
      invalidDescription="This invite link is missing or has expired. Ask your Garage Pro administrator to send a new invite."
      invalidActionHref="/login"
      invalidActionLabel="Go to Login"
      successTitle="Password Set"
      successDescription="Your account is ready. You can now log in with your new password."
    />
  );
}

export default function SetPasswordPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-muted-foreground">
            Loading invite link...
          </div>
        }
      >
        <SetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
