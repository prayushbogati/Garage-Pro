'use client';

import * as React from 'react';
import { CalendarDays, ClipboardList, RefreshCw, Wrench } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/status-badge';
import { BsDate } from '@/components/shared/bs-date';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/shared/skeletons';
import { useVehicleServiceLog } from '@/features/vehicles/api/hooks';
import type { Vehicle } from '@/features/vehicles/schemas/vehicle';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';

interface VehicleServiceLogDialogProps {
  vehicle: Vehicle | null;
  onOpenChange: (open: boolean) => void;
}

export function VehicleServiceLogDialog({ vehicle, onOpenChange }: VehicleServiceLogDialogProps) {
  const { data, isPending, isError, error, refetch } = useVehicleServiceLog(vehicle?.id ?? '');

  const entries = data ?? [];
  const normalised = isError ? normaliseError(error) : null;

  return (
    <Dialog open={Boolean(vehicle)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader className="pr-8">
          <DialogTitle>Service Log</DialogTitle>
          <DialogDescription>
            {vehicle
              ? `${vehicle.name} · ${vehicle.plateNumber}`
              : 'Service history for this vehicle'}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto pr-1">
          {isPending && (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton width="7rem" height="0.875rem" />
                    <Skeleton width="5rem" height="1.25rem" radius="9999px" />
                  </div>
                  <div className="mt-3 space-y-2">
                    <Skeleton width="70%" height="0.875rem" />
                    <Skeleton width="45%" height="0.75rem" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isPending && isError && normalised && (
            <ErrorState
              title={
                normalised.status === 404 ? 'Service log not found' : 'Could not load service log'
              }
              description={
                normalised.status === 404
                  ? 'This vehicle could not be found.'
                  : getErrorMessage(normalised.code, normalised.message)
              }
              action={
                normalised.status !== 404 ? (
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    <RefreshCw />
                    Try Again
                  </Button>
                ) : undefined
              }
            />
          )}

          {!isPending && !isError && entries.length === 0 && (
            <EmptyState
              title="No service history yet"
              description="Completed and active service requests for this vehicle will appear here."
            />
          )}

          {!isPending && !isError && entries.length > 0 && (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          {entry.code}
                        </span>
                        <StatusBadge status={entry.status} />
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold leading-5 text-foreground">
                        {entry.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                      <BsDate date={entry.requestedAt} />
                    </div>
                  </div>

                  {entry.issueDescription && (
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {entry.issueDescription}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Wrench aria-hidden="true" className="h-3.5 w-3.5" />
                      {entry.mechanic ? entry.mechanic.name : 'Mechanic not assigned yet'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClipboardList aria-hidden="true" className="h-3.5 w-3.5" />
                      {entry.invoice ? `Invoice ${entry.invoice.code}` : 'No invoice yet'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
