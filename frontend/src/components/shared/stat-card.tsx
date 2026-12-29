'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/lib/format/money';

export type StatCardIconTone = 'brand' | 'info' | 'success' | 'warning';
export type StatCardValueFormat = 'plain' | 'money';

export interface StatCardProps {
  title: string;
  value: string | number;
  /** How `value` is rendered. Defaults to `plain` so counts never get a currency prefix. */
  valueFormat?: StatCardValueFormat;
  subtitle?: string;
  trend?: { value: string; up: boolean };
  icon?: React.ReactNode;
  iconTone?: StatCardIconTone;
  className?: string;
}

const ICON_TONE_CLASSES: Record<StatCardIconTone, string> = {
  brand: 'bg-danger-soft text-primary',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
};

export function StatCard({
  title,
  value,
  valueFormat = 'plain',
  subtitle,
  trend,
  icon,
  iconTone = 'brand',
  className,
}: StatCardProps) {
  const displayValue = valueFormat === 'money' ? formatMoney(value) : value;

  return (
    <div className={cn('rounded-xl border border-border bg-card p-5 shadow-sm', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.08em] text-muted-foreground">
            {title}
          </h3>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="truncate text-[30px] font-bold leading-none tracking-[-0.02em] text-foreground">
              {displayValue}
            </span>
            {trend && (
              <span
                className={cn(
                  'text-xs font-semibold',
                  trend.up ? 'text-success' : 'text-destructive'
                )}
              >
                {trend.value}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-2 text-xs leading-4 text-muted-foreground">{subtitle}</p>}
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg [&_svg]:h-[18px] [&_svg]:w-[18px]',
              ICON_TONE_CLASSES[iconTone]
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
