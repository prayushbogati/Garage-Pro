'use client';

import * as React from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { ProfileForm } from '@/features/profile/components/profile-form';
import { ChangePasswordForm } from '@/features/profile/components/change-password-form';

export default function MechanicAccountPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My Account"
        description="Manage your personal information, security credentials, registered workshop contacts, and communication preferences."
      />
      {/* Mechanics have no stored address in the backend, so address fields are hidden (approved deviation). */}
      <ProfileForm showAddress={false} />
      <ChangePasswordForm />
    </div>
  );
}
