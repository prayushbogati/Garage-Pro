'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Check,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/shared/error-state';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { PageHeader } from '@/components/shared/page-header';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useProfile, useUpdateProfile } from '@/features/profile/api/hooks';
import { toApiPhone, toLocalPhone, type Profile } from '@/features/profile/schemas/profile';
import { useGarageSettings, useUpdateGarageSettings } from '../api/hooks';
import {
  GARAGE_SETTINGS_FIELDS,
  settingsFormSchema,
  type GarageSettings,
  type SettingsFormInput,
  type UpdateGarageSettingsInput,
} from '../schemas/settings';

function toFormValues(profile: Profile, garage: GarageSettings): SettingsFormInput {
  return {
    fullName: profile.fullName ?? '',
    phone: toLocalPhone(profile.phone),
    garageName: garage.garageName ?? '',
    panNumber: garage.panNumber ?? '',
    hotlinePhone: garage.hotlinePhone ?? '',
    city: garage.city ?? '',
    streetAddress: garage.streetAddress ?? '',
  };
}

interface SettingsFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  icon: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

function SettingsField({
  id,
  label,
  required,
  error,
  icon,
  className,
  children,
}: SettingsFieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold leading-none text-foreground">
        {label}
        {required && <span className="ml-1 text-primary">*</span>}
      </label>
      <div
        className={cn(
          'flex h-11 items-center gap-3 rounded-lg border border-input bg-background px-3.5 shadow-sm transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15',
          error &&
            'border-destructive focus-within:border-destructive focus-within:ring-destructive/20'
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

function SectionHeading({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1.5">
      <h2 className="flex items-center gap-2.5 text-xl font-bold tracking-[-0.01em] text-foreground lg:text-[22px]">
        <span className="text-primary [&_svg]:h-[22px] [&_svg]:w-[22px]">{icon}</span>
        {title}
      </h2>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

export function AdminSettings() {
  const { toast } = useToast();
  const profileQuery = useProfile();
  const garageQuery = useGarageSettings();
  const updateProfile = useUpdateProfile();
  const updateGarage = useUpdateGarageSettings();

  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const profile = profileQuery.data;
  const garage = garageQuery.data;

  const form = useForm<SettingsFormInput>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      garageName: '',
      panNumber: '',
      hotlinePhone: '',
      city: '',
      streetAddress: '',
    },
  });

  const saving = updateProfile.isPending || updateGarage.isPending;

  React.useEffect(() => {
    if (saving) return;
    if (profile && garage) {
      form.reset(toFormValues(profile, garage));
    }
  }, [profile, garage, saving, form]);

  async function onSubmit(values: SettingsFormInput) {
    if (!profile || !garage) return;
    setFormError(null);

    try {
      await updateProfile.mutateAsync({
        fullName: values.fullName.trim(),
        phone: toApiPhone(values.phone),
      });
    } catch (err) {
      const error = normaliseError(err);
      if (error.code === 'PHONE_ALREADY_EXISTS') {
        form.setError('phone', {
          type: 'server',
          message: 'This phone number is already in use by another account.',
        });
        return;
      }
      if (error.code === 'VALIDATION_FAILED' && error.details?.length) {
        let matched = false;
        error.details.forEach((detail) => {
          if (detail.field === 'fullName' || detail.field === 'phone') {
            form.setError(detail.field as FieldPath<SettingsFormInput>, {
              type: 'server',
              message: detail.message,
            });
            matched = true;
          }
        });
        if (matched) return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
      return;
    }

    const garagePayload: UpdateGarageSettingsInput = {
      garageName: values.garageName.trim(),
      panNumber: values.panNumber.trim(),
      hotlinePhone: values.hotlinePhone.trim(),
      city: values.city.trim(),
      streetAddress: values.streetAddress.trim(),
      defaultDueDays: garage.defaultDueDays,
      taxPercent: Number(garage.taxPercent),
    };

    try {
      await updateGarage.mutateAsync(garagePayload);
    } catch (err) {
      const error = normaliseError(err);
      if (error.code === 'VALIDATION_FAILED' && error.details?.length) {
        const unmatched: string[] = [];
        let matched = false;
        error.details.forEach((detail) => {
          if (GARAGE_SETTINGS_FIELDS.includes(detail.field)) {
            form.setError(detail.field as FieldPath<SettingsFormInput>, {
              type: 'server',
              message: detail.message,
            });
            matched = true;
          } else {
            unmatched.push(detail.message);
          }
        });
        if (unmatched.length > 0) {
          setFormError({ message: unmatched.join(' '), requestId: error.requestId });
        }
        if (matched || unmatched.length > 0) return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
      return;
    }

    toast({
      title: 'Settings saved',
      description: 'Your profile and garage details have been updated.',
    });
  }

  const loading = profileQuery.isPending || garageQuery.isPending;
  const loadError = profileQuery.isError
    ? profileQuery.error
    : garageQuery.isError
      ? garageQuery.error
      : null;

  if (loading && !profile && !garage) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Settings"
          description="Manage your personal administrative credentials and registered garage business profile."
        />
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm lg:p-8">
          <div className="space-y-2">
            <div className="h-6 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-80 animate-pulse rounded bg-muted" />
          </div>
          <div className="mt-8 grid gap-x-8 gap-y-7 md:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-3">
                <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !profile || !garage) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Settings"
          description="Manage your personal administrative credentials and registered garage business profile."
        />
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load settings"
            description={
              loadError ? getErrorMessage(loadError.code, loadError.message) : 'Please try again.'
            }
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void profileQuery.refetch();
                  void garageQuery.refetch();
                }}
              >
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const errors = form.formState.errors;
  const inputClass = 'h-full flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Manage your personal administrative credentials and registered garage business profile."
      />

      <section className="rounded-xl border border-border bg-card p-6 shadow-sm lg:p-8">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-8">
          {formError && (
            <FormErrorBanner message={formError.message} requestId={formError.requestId} />
          )}

          <div className="space-y-7">
            <SectionHeading
              icon={<User />}
              title="Profile & Account Details"
              description="Update your administrative personal information, login credentials, and contact details."
            />

            <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
              <SettingsField
                id="settings-full-name"
                label="Full Name"
                required
                icon={<User />}
                error={errors.fullName?.message}
              >
                <Input
                  id="settings-full-name"
                  {...form.register('fullName')}
                  placeholder="Your full name"
                  autoComplete="name"
                  className={inputClass}
                  aria-invalid={Boolean(errors.fullName)}
                />
              </SettingsField>

              <SettingsField
                id="settings-phone"
                label="Phone Number"
                required
                icon={<Phone />}
                error={errors.phone?.message}
              >
                <span className="shrink-0 select-none font-mono text-sm font-medium text-foreground">
                  +977
                </span>
                <Input
                  id="settings-phone"
                  {...form.register('phone')}
                  type="tel"
                  inputMode="numeric"
                  placeholder="9841234567"
                  autoComplete="tel-national"
                  maxLength={10}
                  className={inputClass}
                  aria-invalid={Boolean(errors.phone)}
                />
              </SettingsField>

              <SettingsField id="settings-email" label="Email Address" required icon={<Mail />}>
                <Input
                  id="settings-email"
                  type="email"
                  value={profile.email}
                  readOnly
                  aria-readonly="true"
                  className={cn(inputClass, 'cursor-not-allowed text-muted-foreground')}
                />
              </SettingsField>
            </div>
          </div>

          <div className="h-px w-full bg-border" />

          <div className="space-y-7">
            <SectionHeading
              icon={<Building2 />}
              title="Garage Business Details"
              description="Registered workshop business identity, tax credentials, and physical workshop location."
            />

            <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
              <SettingsField
                id="settings-garage-name"
                label="Garage / Workshop Name"
                required
                icon={<Building2 />}
                error={errors.garageName?.message}
              >
                <Input
                  id="settings-garage-name"
                  {...form.register('garageName')}
                  placeholder="Garage Pro Auto Works"
                  autoComplete="organization"
                  className={inputClass}
                  aria-invalid={Boolean(errors.garageName)}
                />
              </SettingsField>

              <SettingsField
                id="settings-pan"
                label="PAN / Registration No."
                required
                icon={<FileText />}
                error={errors.panNumber?.message}
              >
                <Input
                  id="settings-pan"
                  {...form.register('panNumber')}
                  placeholder="e.g. 601948192"
                  className={inputClass}
                  aria-invalid={Boolean(errors.panNumber)}
                />
              </SettingsField>

              <SettingsField
                id="settings-hotline"
                label="Workshop Hotline Phone"
                required
                icon={<Phone />}
                error={errors.hotlinePhone?.message}
              >
                <Input
                  id="settings-hotline"
                  {...form.register('hotlinePhone')}
                  type="tel"
                  placeholder="+977 1-4782910"
                  autoComplete="tel"
                  className={inputClass}
                  aria-invalid={Boolean(errors.hotlinePhone)}
                />
              </SettingsField>

              <SettingsField
                id="settings-city"
                label="City / Municipality"
                required
                icon={<MapPin />}
                error={errors.city?.message}
              >
                <Input
                  id="settings-city"
                  {...form.register('city')}
                  placeholder="e.g. Kathmandu Metropolitan"
                  autoComplete="address-level2"
                  className={inputClass}
                  aria-invalid={Boolean(errors.city)}
                />
              </SettingsField>

              <SettingsField
                id="settings-street"
                label="Street Address & Landmark"
                required
                icon={<MapPin />}
                error={errors.streetAddress?.message}
                className="md:col-span-2"
              >
                <Input
                  id="settings-street"
                  {...form.register('streetAddress')}
                  placeholder="e.g. Ring Road, Koteshwor-32 (Near Balkumari Bridge)"
                  autoComplete="street-address"
                  className={inputClass}
                  aria-invalid={Boolean(errors.streetAddress)}
                />
              </SettingsField>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                form.reset(toFormValues(profile, garage));
              }}
              disabled={saving || !form.formState.isDirty}
              className="inline-flex items-center gap-2 text-sm font-semibold text-foreground/80 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Discard Changes
            </button>
            <Button
              type="submit"
              variant="info"
              disabled={saving}
              className="h-11 rounded-lg px-6 text-sm font-semibold"
            >
              {saving ? <Loader2 className="animate-spin" /> : <Check />}
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
