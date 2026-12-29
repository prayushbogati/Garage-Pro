import * as React from 'react';
import { CheckCircle2, CircleAlert, Clock3, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AuthAlertTone = 'error' | 'success' | 'warning' | 'info';

export interface AuthAlertProps {
  tone?: AuthAlertTone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<AuthAlertTone, string> = {
  error: 'bg-danger-soft text-danger-soft-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
};

const TONE_ICONS: Record<AuthAlertTone, React.ComponentType<{ className?: string }>> = {
  error: CircleAlert,
  success: CheckCircle2,
  warning: Clock3,
  info: Info,
};

export function AuthAlert({ tone = 'error', title, children, className }: AuthAlertProps) {
  const Icon = TONE_ICONS[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm leading-5',
        TONE_CLASSES[tone],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  );
}
