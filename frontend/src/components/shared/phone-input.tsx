'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  className?: string;
}

export function PhoneInput({
  value,
  onChange,
  label = 'Phone',
  placeholder = '9812345678',
  disabled,
  required,
  error,
  className,
}: PhoneInputProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label
        className={cn(
          'text-[13px] font-semibold',
          required ? 'text-foreground' : 'text-foreground/80'
        )}
      >
        {label}
        {required && <span className="ml-1 text-primary">*</span>}
      </Label>
      <div
        className={cn(
          'flex h-10 items-stretch overflow-hidden rounded-lg border border-input bg-background shadow-sm transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15',
          error && 'border-destructive focus-within:ring-destructive/20',
          className
        )}
      >
        <span className="flex select-none items-center border-r border-border bg-secondary/50 px-3 text-sm font-medium text-muted-foreground">
          +977
        </span>
        <Input
          type="tel"
          inputMode="numeric"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          required={required}
          className="h-full rounded-none border-0 bg-transparent px-3 shadow-none focus-visible:ring-0"
        />
      </div>
      {error && <p className="text-xs leading-4 text-destructive">{error}</p>}
    </div>
  );
}
