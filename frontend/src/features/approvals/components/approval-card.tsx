'use client';

import * as React from 'react';
import { Check, Clock3, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InitialsAvatar, type InitialsAvatarProps } from '@/components/shared/initials-avatar';
import { formatAppliedDate } from '@/lib/format/date';
import type { ApprovalApplicant } from '../schemas/approval';

const TONES: Array<NonNullable<InitialsAvatarProps['tone']>> = [
  'success',
  'info',
  'brand',
  'warning',
];

function toneForName(name: string): NonNullable<InitialsAvatarProps['tone']> {
  const total = Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return TONES[total % TONES.length];
}

export interface ApprovalCardProps {
  applicant: ApprovalApplicant;
  pending?: boolean;
  actionsDisabled?: boolean;
  onApprove: (applicant: ApprovalApplicant) => void;
  onDecline: (applicant: ApprovalApplicant) => void;
}

export function ApprovalCard({
  applicant,
  pending = false,
  actionsDisabled = false,
  onApprove,
  onDecline,
}: ApprovalCardProps) {
  const disabled = pending || actionsDisabled;

  return (
    <article className="flex flex-col rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <InitialsAvatar name={applicant.fullName} tone={toneForName(applicant.fullName)} />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold leading-5 text-foreground">
              {applicant.fullName}
            </h3>
            <p className="font-mono text-[11px] leading-4 text-muted-foreground">
              {applicant.code}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-md border border-success/30 bg-success-soft px-2 py-0.5 text-[10.5px] font-bold leading-[1.35] text-success-soft-foreground">
          Mechanic
        </span>
      </div>

      <div className="mt-3.5 space-y-1 rounded-lg bg-muted px-3 py-2.5">
        <p className="font-mono text-xs font-semibold leading-5 text-foreground">
          {applicant.phone ?? 'No phone provided'}
        </p>
        <p className="truncate text-[11px] leading-4 text-muted-foreground">{applicant.email}</p>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] leading-4 text-muted-foreground">
        <Clock3 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        {formatAppliedDate(applicant.createdAt)}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="success"
          size="sm"
          className="h-9 w-full"
          disabled={disabled}
          onClick={() => onApprove(applicant)}
        >
          {pending ? <Loader2 className="animate-spin" /> : <Check />}
          Approve
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="h-9 w-full"
          disabled={disabled}
          onClick={() => onDecline(applicant)}
        >
          <X />
          Decline
        </Button>
      </div>
    </article>
  );
}
