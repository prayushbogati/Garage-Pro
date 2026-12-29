'use client';

import * as React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface StatusBadgeProps {
  status: string;
  /** Overrides the label derived from the status (e.g. derived invoice due text). */
  label?: string;
  /** Overrides the colour tone derived from the status. */
  tone?: StatusTone;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
};

const STATUS_CONFIG: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'info' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  DRAFT: { label: 'Draft', tone: 'neutral' },
  ISSUED: { label: 'Issued', tone: 'info' },
  PAID: { label: 'Paid', tone: 'success' },
  DISPUTED: { label: 'Disputed', tone: 'danger' },
  VOID: { label: 'Void', tone: 'neutral' },
  ACTIVE: { label: 'Active', tone: 'success' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  PENDING_APPROVAL: { label: 'Pending Approval', tone: 'warning' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  IN_STOCK: { label: 'In Stock', tone: 'success' },
  LOW_STOCK: { label: 'Low Stock', tone: 'warning' },
  OUT_OF_STOCK: { label: 'Out of Stock', tone: 'danger' },
  ON_DUTY: { label: 'On Duty', tone: 'success' },
  BUSY: { label: 'Busy', tone: 'warning' },
  AVAILABLE: { label: 'Available', tone: 'success' },
  OFF_DUTY: { label: 'Off Duty', tone: 'neutral' },
  INDIVIDUAL: { label: 'Individual', tone: 'neutral' },
  FLEET_PARTNER: { label: 'Fleet Partner', tone: 'info' },
};

export function StatusBadge({ status, label, tone, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, tone: 'neutral' as StatusTone };
  const resolvedTone = tone ?? config.tone;
  const resolvedLabel = label ?? config.label;
  const showCheck = status === 'COMPLETED' || status === 'PAID';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none',
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {showCheck ? (
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      ) : (
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      )}
      {resolvedLabel}
    </span>
  );
}
