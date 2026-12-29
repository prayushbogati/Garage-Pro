'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/shared/form-field';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { useChangePassword } from '@/features/profile/api/hooks';
import { changePasswordSchema, type ChangePasswordInput } from '@/features/profile/schemas/profile';

export function ChangePasswordForm() {
  const { toast } = useToast();
  const changePasswordMutation = useChangePassword();
  const [formError, setFormError] = React.useState<string | null>(null);

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const pending = changePasswordMutation.isPending;

  async function onSubmit(values: ChangePasswordInput) {
    setFormError(null);
    try {
      await changePasswordMutation.mutateAsync(values);
      form.reset();
      toast({
        title: 'Password changed',
        description: 'Your password has been updated successfully.',
      });
    } catch (err) {
      const error = normaliseError(err);
      if (error.code === 'INVALID_CREDENTIALS') {
        form.setError('currentPassword', {
          type: 'server',
          message: 'Current password is incorrect.',
        });
        return;
      }
      if (error.action === 'form-field' && error.details?.length) {
        let matched = false;
        for (const detail of error.details) {
          const field = detail.field as FieldPath<ChangePasswordInput>;
          if (field === 'currentPassword' || field === 'newPassword') {
            form.setError(field, { type: 'server', message: detail.message });
            matched = true;
          }
        }
        if (matched) return;
      }
      setFormError(getErrorMessage(error.code, error.message));
    }
  }

  const errors = form.formState.errors;

  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-sm lg:p-8">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-[-0.01em] text-foreground lg:text-[22px]">
          Security
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Change the password used to sign in to your account.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-7 space-y-6">
        {formError && <FormErrorBanner message={formError} />}
        <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          <FormField label="Current Password" required error={errors.currentPassword?.message}>
            <Input
              {...form.register('currentPassword')}
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={pending}
            />
          </FormField>
          <FormField label="New Password" required error={errors.newPassword?.message}>
            <Input
              {...form.register('newPassword')}
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              disabled={pending}
            />
          </FormField>
        </div>
        <div>
          <Button type="submit" variant="info" disabled={pending} className="px-6">
            {pending ? <Loader2 className="animate-spin" /> : <Check />}
            {pending ? 'Updating...' : 'Change Password'}
          </Button>
        </div>
      </form>
    </section>
  );
}
