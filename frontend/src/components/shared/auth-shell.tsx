import * as React from 'react';
import { cn } from '@/lib/utils';

const DEFAULT_HIGHLIGHTS = [
  'Secure Login',
  'Customer Dashboard',
  'Service Tracking',
  'Invoice Access',
];

export interface AuthShellProps {
  children: React.ReactNode;
  /** Max-width utility for the card column (e.g. `max-w-[480px]`, `max-w-[572px]`). */
  widthClassName?: string;
  /** Padding/rounding overrides for the white card surface. */
  cardClassName?: string;
  /** Optional content rendered below the card on the cream panel. */
  footer?: React.ReactNode;
  highlights?: string[];
}

/**
 * Shared split-screen frame for public auth pages (designs 01/02):
 * red brand panel with the Garage Pro badge on the left, cream canvas with the
 * white form card on the right. Collapses to a single column on tablet/mobile.
 */
export function AuthShell({
  children,
  widthClassName = 'max-w-[480px]',
  cardClassName = 'p-7 sm:p-10',
  footer,
  highlights = DEFAULT_HIGHLIGHTS,
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-cream lg:grid lg:min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="hidden min-h-screen flex-col items-center justify-center bg-brand-auth px-10 py-10 text-center text-primary-foreground lg:flex">
        <img
          src="/images/garage-pro-logo.png"
          alt="Garage Pro badge"
          className="h-[250px] w-[250px] rounded-[6px] object-contain shadow-lg"
        />
        <h1 className="mt-9 text-[42px] font-normal leading-tight tracking-[-0.02em]">
          Garage Pro
        </h1>
        <p className="mt-4 max-w-[640px] text-[20px] leading-snug">
          Smart Vehicle Service &amp; Workshop Management Platform
        </p>
        <ul className="mt-9 space-y-4 text-[18px]">
          {highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen items-start justify-start px-5 pb-10 sm:px-8 sm:pt-10 sm:pb-16 lg:min-h-screen lg:items-center lg:justify-center lg:px-8 lg:py-6">
        <div className={cn('w-full', widthClassName)}>
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <img
              src="/images/garage-pro-logo.png"
              alt="Garage Pro badge"
              className="h-12 w-12 rounded-lg object-cover"
            />
            <span className="text-2xl font-bold tracking-tight text-primary">Garage Pro</span>
          </div>

          <div
            className={cn(
              'rounded-2xl border border-border/80 bg-background shadow-xl',
              cardClassName
            )}
          >
            {children}
          </div>

          {footer && <div className="mt-5 text-center">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
