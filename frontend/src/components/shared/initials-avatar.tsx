import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InitialsAvatarProps {
  name: string;
  /** Optional override for the tone; defaults to `info`. */
  tone?: 'info' | 'brand' | 'warning' | 'success';
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<InitialsAvatarProps['tone']>, string> = {
  info: 'bg-info-soft text-info-soft-foreground',
  brand: 'bg-brand-soft text-primary',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function InitialsAvatar({ name, tone = 'info', className }: InitialsAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold',
        TONE_CLASSES[tone],
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}
