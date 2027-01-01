'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, ShieldCheck, User, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/lib/api/errors';
import { AuthShell } from '@/components/shared/auth-shell';
import { AuthAlert } from '@/components/shared/auth-alert';
import { PasswordInput } from '@/components/shared/password-input';
import { GoogleIcon, FacebookIcon } from '@/components/shared/social-icons';

const signupSchema = z
  .object({
    role: z.enum(['CUSTOMER', 'MECHANIC']),
    fullName: z.string().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    phone: z
      .string()
      .regex(/^(?:9[0-8]\d{8}|01-\d{7})$/, 'Enter a valid 10-digit Nepali mobile number'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type SignupValues = z.infer<typeof signupSchema>;
type FieldName = keyof SignupValues;

const FIELD_NAMES: FieldName[] = [
  'role',
  'fullName',
  'email',
  'phone',
  'password',
  'confirmPassword',
];

const ROLES: Array<{
  value: SignupValues['role'];
  title: string;
  icon: typeof User;
}> = [
  {
    value: 'CUSTOMER',
    title: 'Customer',
    icon: User,
  },
  {
    value: 'MECHANIC',
    title: 'Mechanic',
    icon: Wrench,
  },
];

const labelClass =
  'mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/80';
const inputClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground shadow-sm placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15';

export default function SignupPage() {
  const router = useRouter();
  const [bannerError, setBannerError] = useState('');
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      role: 'CUSTOMER',
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const selectedRole = watch('role');

  async function onSubmit(values: SignupValues) {
    setBannerError('');
    const phone = values.phone.startsWith('01-') ? values.phone : `+977${values.phone}`;

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: values.role,
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone,
          password: values.password,
          confirmPassword: values.confirmPassword,
        }),
      });

      const data = (await res.json()) as {
        data?: { status?: string; message?: string };
        error?: {
          code?: string;
          message?: string;
          details?: Array<{ field: string; message: string }>;
        };
      };

      if (!res.ok) {
        const code = data.error?.code ?? '';
        if (code === 'EMAIL_ALREADY_EXISTS') {
          setError('email', { message: getErrorMessage(code, 'Email already exists') });
          return;
        }
        if (code === 'PHONE_ALREADY_EXISTS') {
          setError('phone', { message: getErrorMessage(code, 'Phone already exists') });
          return;
        }
        if (res.status === 422 && data.error?.details?.length) {
          let matched = false;
          for (const detail of data.error.details) {
            if ((FIELD_NAMES as string[]).includes(detail.field)) {
              setError(detail.field as FieldName, { message: detail.message });
              matched = true;
            }
          }
          if (!matched) {
            setBannerError(data.error.message ?? 'Signup failed');
          }
          return;
        }
        setBannerError(getErrorMessage(code, data.error?.message ?? 'Signup failed'));
        return;
      }

      if (values.role === 'MECHANIC' || data.data?.status === 'PENDING_APPROVAL') {
        setPendingMessage(
          data.data?.message ??
            'Your mechanic account is pending admin approval. You can log in once approved.'
        );
        return;
      }

      router.replace('/login');
    } catch {
      setBannerError('Signup request failed. Please try again.');
    }
  }

  return (
    <AuthShell widthClassName="max-w-[572px]" cardClassName="p-5 sm:p-6">
      {pendingMessage ? (
        <div className="flex flex-col items-center py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-warning-soft text-warning-soft-foreground">
            <ShieldCheck className="h-8 w-8" strokeWidth={1.75} />
          </span>
          <h2 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">
            Application Submitted
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{pendingMessage}</p>
          <Link
            href="/login"
            className="mt-7 inline-flex h-11 items-center justify-center rounded-lg bg-brand-auth px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-auth/90"
          >
            Back to Login
          </Link>
        </div>
      ) : (
        <>
          <h2 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">
            Create Your Account
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
            Join Garage to manage work orders, inventory, and ledger.
          </p>

          {bannerError && (
            <AuthAlert tone="error" className="mt-5">
              {bannerError}
            </AuthAlert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-3 space-y-2" noValidate>
            <div>
              <span className={labelClass}>
                Select Your Role <span className="text-primary">*</span>
              </span>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Role">
                {ROLES.map((role) => {
                  const Icon = role.icon;
                  const selected = selectedRole === role.value;
                  return (
                    <button
                      key={role.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setValue('role', role.value, { shouldValidate: true })}
                      className={cn(
                        'relative flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-lg border px-4 py-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
                        selected
                          ? 'border-primary bg-background shadow-[0_0_0_1px_hsl(var(--primary))]'
                          : 'border-border bg-background hover:border-primary/40'
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
                          selected
                            ? 'bg-secondary text-primary'
                            : 'bg-secondary/70 text-muted-foreground'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                      <span className="text-[13px] font-semibold leading-none text-foreground">
                        {role.title}
                      </span>
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {errors.role && (
                <p className="mt-1.5 text-xs text-destructive">{errors.role.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="fullName" className={labelClass}>
                Full Name <span className="text-primary">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                {...register('fullName')}
                placeholder="Enter your full name"
                className={cn(inputClass, 'h-10')}
              />
              {errors.fullName && (
                <p className="mt-1.5 text-xs text-destructive">{errors.fullName.message}</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="email" className={labelClass}>
                  Email Address <span className="text-primary">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className={cn(inputClass, 'h-10')}
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="phone" className={labelClass}>
                  Phone Number <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    +977
                  </span>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    {...register('phone')}
                    placeholder="98XXXXXXXX"
                    className={cn(inputClass, 'h-10 pl-14')}
                  />
                </div>
                {errors.phone && (
                  <p className="mt-1.5 text-xs text-destructive">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="password" className={labelClass}>
                  Password <span className="text-primary">*</span>
                </label>
                <PasswordInput
                  id="password"
                  autoComplete="new-password"
                  className="h-10"
                  {...register('password')}
                  placeholder="Min. 8 characters"
                />
                {errors.password && (
                  <p className="mt-1.5 text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="confirmPassword" className={labelClass}>
                  Confirm Password <span className="text-primary">*</span>
                </label>
                <PasswordInput
                  id="confirmPassword"
                  autoComplete="new-password"
                  className="h-10"
                  {...register('confirmPassword')}
                  placeholder="Repeat password"
                />
                {errors.confirmPassword && (
                  <p className="mt-1.5 text-xs text-destructive">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'h-11 w-full rounded-lg text-[15px] font-semibold text-primary-foreground shadow-sm transition-colors',
                isSubmitting
                  ? 'cursor-not-allowed bg-brand-auth/60'
                  : 'bg-brand-auth hover:bg-brand-auth/90'
              )}
            >
              {isSubmitting ? 'Creating account...' : 'Signup'}
            </button>
          </form>

          <div className="my-3 flex items-center gap-4">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Or
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled
              className="flex h-10 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-lg border border-input bg-background text-sm font-medium text-foreground opacity-60 transition-colors"
            >
              <GoogleIcon />
              Continue with Google
            </button>
            <button
              type="button"
              disabled
              className="flex h-10 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-lg border border-input bg-background text-sm font-medium text-foreground opacity-60 transition-colors"
            >
              <FacebookIcon />
              Continue with Facebook
            </button>
          </div>

          <p className="mt-3 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Log In
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
