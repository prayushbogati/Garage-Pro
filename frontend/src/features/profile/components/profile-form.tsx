'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Check, Loader2, Mail, MapPin, Phone, RefreshCw, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/shared/error-state';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useProfile, useUpdateProfile } from '@/features/profile/api/hooks';
import {
  toApiPhone,
  toLocalPhone,
  updateProfileFormSchema,
  type Profile,
  type UpdateProfileFormInput,
  type UpdateProfileInput,
} from '@/features/profile/schemas/profile';

function toFormValues(profile: Profile): UpdateProfileFormInput {
  return {
    fullName: profile.fullName ?? '',
    phone: toLocalPhone(profile.phone),
    city: profile.city ?? '',
    streetAddress: profile.streetAddress ?? '',
  };
}

interface UnderlineFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

function UnderlineField({ label, required, error, icon, children }: UnderlineFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[13px] font-semibold leading-none text-foreground">
        {label}
        {required && <span className="ml-1 text-primary">*</span>}
      </label>
      <div
        className={cn(
          'flex h-11 items-center gap-3 border-b border-border transition-colors focus-within:border-primary',
          error && 'border-destructive'
        )}
      >
        <span
          aria-hidden="true"
          className="flex shrink-0 items-center text-muted-foreground [&_svg]:h-[18px] [&_svg]:w-[18px]"
        >
          {icon}
        </span>
        {children}
      </div>
      {error && <p className="text-xs leading-4 text-destructive">{error}</p>}
    </div>
  );
}

export interface ProfileFormProps {
  /** Whether to show the City / Street Address fields (mechanics have no stored address). */
  showAddress?: boolean;
}

export function ProfileForm({ showAddress = true }: ProfileFormProps = {}) {
  const { toast } = useToast();
  const { data: profile, isPending, isError, error, refetch } = useProfile();
  const updateMutation = useUpdateProfile();
  const [formError, setFormError] = React.useState<string | null>(null);

  const form = useForm<UpdateProfileFormInput>({
    resolver: zodResolver(updateProfileFormSchema),
    defaultValues: { fullName: '', phone: '', city: '', streetAddress: '' },
  });

  React.useEffect(() => {
    if (profile) form.reset(toFormValues(profile));
  }, [profile, form]);

  const saving = updateMutation.isPending;

  async function onSubmit(values: UpdateProfileFormInput) {
    setFormError(null);
    const payload: UpdateProfileInput = {
      fullName: values.fullName.trim(),
      phone: toApiPhone(values.phone),
      ...(showAddress
        ? {
            city: (values.city ?? '').trim(),
            streetAddress: (values.streetAddress ?? '').trim(),
          }
        : {}),
    };
    try {
      const updated = await updateMutation.mutateAsync(payload);
      form.reset(toFormValues(updated));
      toast({ title: 'Profile updated', description: 'Your changes have been saved.' });
    } catch (err) {
      const normalised = normaliseError(err);
      if (normalised.code === 'PHONE_ALREADY_EXISTS') {
        form.setError('phone', { type: 'server', message: 'This phone number is already in use.' });
        return;
      }
      if (normalised.action === 'form-field' && normalised.details?.length) {
        let matched = false;
        for (const detail of normalised.details) {
          const field = detail.field as FieldPath<UpdateProfileFormInput>;
          if (
            field === 'fullName' ||
            field === 'phone' ||
            field === 'city' ||
            field === 'streetAddress'
          ) {
            form.setError(field, { type: 'server', message: detail.message });
            matched = true;
          }
        }
        if (matched) return;
      }
      setFormError(getErrorMessage(normalised.code, normalised.message));
    }
  }

  if (isPending) {
    return (
      <section className="rounded-xl border border-border bg-card p-6 shadow-sm lg:p-8">
        <div className="space-y-2">
          <div className="h-6 w-64 animate-pulse rounded bg-muted" />
          <div className="h-4 w-80 animate-pulse rounded bg-muted" />
        </div>
        <div className="mt-8 grid gap-x-8 gap-y-7 md:grid-cols-2">
          {(showAddress ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((i) => (
            <div key={i} className="space-y-3">
              <div className="h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="h-9 w-full animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (isError || !profile) {
    return (
      <section className="rounded-xl border border-border bg-card shadow-sm">
        <ErrorState
          title="Could not load your profile"
          description={getErrorMessage(error?.code, error?.message ?? 'Please try again.')}
          action={
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw />
              Try Again
            </Button>
          }
        />
      </section>
    );
  }

  const errors = form.formState.errors;
  const inputClass = 'h-full flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0';

  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-sm lg:p-8">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-[-0.01em] text-foreground lg:text-[22px]">
          Personal Profile &amp; Contact Details
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {showAddress
            ? 'Update your name, contact numbers, and workshop billing address.'
            : 'Update your name and contact details.'}
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-7 space-y-7">
        {formError && <FormErrorBanner message={formError} />}

        <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          <UnderlineField
            label="Full Name"
            required
            icon={<User />}
            error={errors.fullName?.message}
          >
            <Input
              {...form.register('fullName')}
              placeholder="Your full name"
              autoComplete="name"
              className={inputClass}
            />
          </UnderlineField>

          <UnderlineField
            label="Phone Number"
            required
            icon={<Phone />}
            error={errors.phone?.message}
          >
            <span className="shrink-0 select-none font-mono text-sm font-medium text-foreground">
              +977
            </span>
            <Input
              {...form.register('phone')}
              type="tel"
              inputMode="numeric"
              placeholder="9841234567"
              autoComplete="tel-national"
              maxLength={10}
              className={inputClass}
            />
          </UnderlineField>

          <UnderlineField label="Email Address" required icon={<Mail />}>
            <Input
              type="email"
              value={profile.email}
              readOnly
              aria-readonly="true"
              className={cn(inputClass, 'cursor-not-allowed text-muted-foreground')}
            />
          </UnderlineField>

          {showAddress && (
            <>
              <UnderlineField
                label="City / Municipality"
                icon={<Building2 />}
                error={errors.city?.message}
              >
                <Input
                  {...form.register('city')}
                  placeholder="e.g. Kathmandu Metropolitan"
                  autoComplete="address-level2"
                  className={inputClass}
                />
              </UnderlineField>

              <UnderlineField
                label="Street Address"
                icon={<MapPin />}
                error={errors.streetAddress?.message}
              >
                <Input
                  {...form.register('streetAddress')}
                  placeholder="e.g. Ring Road, Koteshwor-32"
                  autoComplete="street-address"
                  className={inputClass}
                />
              </UnderlineField>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-2">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              form.reset(toFormValues(profile));
            }}
            disabled={saving || !form.formState.isDirty}
            className="text-sm font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Discard Changes
          </button>
          <Button type="submit" variant="info" disabled={saving} className="px-6">
            {saving ? <Loader2 className="animate-spin" /> : <Check />}
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </section>
  );
}
