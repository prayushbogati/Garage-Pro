'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ label, required, error, hint, children, className }: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label
        className={cn(
          'text-[13px] font-semibold leading-none text-foreground',
          !required && 'text-foreground/80'
        )}
      >
        {label}
        {required && <span className="ml-1 text-primary">*</span>}
      </label>
      {children}
      {error && <p className="text-xs leading-4 text-destructive">{error}</p>}
      {hint && <p className="text-xs leading-4 text-muted-foreground">{hint}</p>}
    </div>
  );
}
