'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { AuthShell } from '@/components/shared/auth-shell';
import { AuthAlert } from '@/components/shared/auth-alert';
import { FormField } from '@/components/shared/form-field';
import { PhoneInput } from '@/components/shared/phone-input';
import { Input } from '@/components/ui/input';
import { authKeys, useCurrentUser } from '@/features/auth/api/use-current-user';
import { useCompleteProfile } from '@/features/auth/api/use-auth-requests';
import { useLogout } from '@/features/auth/api/use-logout';
import {
  completeProfileSchema,
  type CompleteProfileValues,
} from '@/features/auth/schemas/auth-schemas';
import { getErrorMessage } from '@/lib/api/errors';

const FIELD_NAMES = ['phone', 'fullName', 'city', 'streetAddress'] as const;

export default function CompleteProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: currentUser } = useCurrentUser();
  const { submit, pending } = useCompleteProfile();
  const { logout, pending: logoutPending } = useLogout();
  const [bannerError, setBannerError] = React.useState('');

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<CompleteProfileValues>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: {
      phone: '',
      fullName: '',
      city: '',
      streetAddress: '',
    },
  });

  React.useEffect(() => {
    if (currentUser?.fullName && !getValues('fullName')) {
      setValue('fullName', currentUser.fullName);
    }
  }, [currentUser, getValues, setValue]);

  async function onSubmit(values: CompleteProfileValues) {
    setBannerError('');
    const phone = values.phone.startsWith('01-') ? values.phone : `+977${values.phone}`;

    const result = await submit({
      phone,
      fullName: values.fullName?.trim() || undefined,
      city: values.city?.trim() || undefined,
      streetAddress: values.streetAddress?.trim() || undefined,
    });

    if (!result.ok) {
      const code = result.error?.code ?? '';
      if (code === 'PHONE_ALREADY_EXISTS') {
        setError('phone', { message: getErrorMessage(code, 'Phone already exists') });
        return;
      }
      if (result.status === 422 && result.error?.details?.length) {
        let matched = false;
        for (const detail of result.error.details) {
          if (detail.field && (FIELD_NAMES as readonly string[]).includes(detail.field)) {
            setError(detail.field as (typeof FIELD_NAMES)[number], {
              message: detail.message ?? 'Invalid value',
            });
            matched = true;
          }
        }
        if (matched) return;
      }
      setBannerError(getErrorMessage(code, result.error?.message ?? 'Unable to complete profile'));
      return;
    }

    const role = result.data?.role ?? currentUser?.role ?? 'CUSTOMER';
    await queryClient.invalidateQueries({ queryKey: authKeys.me });
    router.replace(`/${role.toLowerCase()}`);
    router.refresh();
  }

  return (
    <AuthShell>
      <h2 className="text-[30px] font-bold leading-tight tracking-[-0.02em] text-foreground">
        Complete Your Profile
      </h2>
      <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
        Add your phone number to finish setting up your Garage Pro customer account.
      </p>
      {currentUser?.email && (
        <p className="mt-1 text-[13px] text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{currentUser.email}</span>
        </p>
      )}

      {bannerError && (
        <AuthAlert tone="error" className="mt-5">
          {bannerError}
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <PhoneInput
              label="Phone Number"
              required
              value={field.value}
              onChange={field.onChange}
              error={errors.phone?.message}
            />
          )}
        />

        <FormField
          label="Full Name"
          hint="Optional — we'll use the name from your account if left blank."
        >
          <Input autoComplete="name" placeholder="e.g. Suresh Shrestha" {...register('fullName')} />
          {errors.fullName && (
            <p className="text-xs leading-4 text-destructive">{errors.fullName.message}</p>
          )}
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="City" hint="Optional">
            <Input
              autoComplete="address-level2"
              placeholder="e.g. Kathmandu"
              {...register('city')}
            />
            {errors.city && (
              <p className="text-xs leading-4 text-destructive">{errors.city.message}</p>
            )}
          </FormField>
          <FormField label="Street Address" hint="Optional">
            <Input
              autoComplete="street-address"
              placeholder="e.g. Baneshwor"
              {...register('streetAddress')}
            />
            {errors.streetAddress && (
              <p className="text-xs leading-4 text-destructive">{errors.streetAddress.message}</p>
            )}
          </FormField>
        </div>

        <button
          type="submit"
          disabled={pending}
          className={`h-12 w-full rounded-lg text-[16px] font-semibold text-primary-foreground shadow-sm transition-colors ${
            pending ? 'cursor-not-allowed bg-brand-auth/60' : 'bg-brand-auth hover:bg-brand-auth/90'
          }`}
        >
          {pending ? 'Saving...' : 'Continue'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Signed in with the wrong account?{' '}
        <button
          type="button"
          onClick={() => void logout()}
          disabled={logoutPending}
          className="font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-60"
        >
          {logoutPending ? 'Signing out...' : 'Sign out'}
        </button>
      </p>
    </AuthShell>
  );
}
