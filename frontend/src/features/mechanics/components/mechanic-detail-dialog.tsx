'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { getErrorMessage } from '@/lib/api/errors';
import { useMechanic } from '../api/hooks';
import type { MechanicRow } from '../schemas/mechanic';

interface MechanicDetailDialogProps {
  mechanic: MechanicRow | null;
  onOpenChange: (open: boolean) => void;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

export function MechanicDetailDialog({ mechanic, onOpenChange }: MechanicDetailDialogProps) {
  const query = useMechanic(mechanic?.id ?? '');
  const detail = mechanic ? query.data : undefined;

  return (
    <Dialog open={Boolean(mechanic)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle className="pr-8">{mechanic?.name ?? 'Mechanic details'}</DialogTitle>
          <DialogDescription>{mechanic?.code ?? ''}</DialogDescription>
        </DialogHeader>

        {query.isError ? (
          <ErrorState
            title="Could not load mechanic details"
            description={getErrorMessage(query.error.code, query.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => query.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        ) : query.isPending ? (
          <div className="space-y-3">
            <Skeleton height="1rem" width="60%" />
            <Skeleton height="1rem" width="80%" />
            <Skeleton height="1rem" width="50%" />
          </div>
        ) : detail ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <DetailRow
              label="Mechanic ID"
              value={<span className="font-mono text-xs">{detail.code}</span>}
            />
            <DetailRow
              label="Status"
              value={
                <StatusBadge
                  status={detail.userStatus}
                  label={detail.userStatus === 'ACTIVE' ? 'Active' : 'Suspended'}
                  tone={detail.userStatus === 'ACTIVE' ? 'success' : 'danger'}
                />
              }
            />
            <DetailRow label="Phone" value={detail.phone ?? '—'} />
            <DetailRow label="Email" value={detail.email} />
            <DetailRow label="Specialization" value={detail.specialization ?? '—'} />
            <DetailRow label="Bay" value={detail.bay ?? '—'} />
            <DetailRow label="Max Concurrent Jobs" value={detail.maxConcurrentJobs} />
            <DetailRow label="On Duty" value={detail.isOnDuty ? 'Yes' : 'No'} />
          </dl>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
