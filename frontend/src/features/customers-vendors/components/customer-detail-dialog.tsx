'use client';

import * as React from 'react';
import { Car, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { BsDate } from '@/components/shared/bs-date';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { getErrorMessage } from '@/lib/api/errors';
import { useCustomer } from '../api/hooks';
import { customerKindLabel, type CustomerRow } from '../schemas/customer';

interface CustomerDetailDialogProps {
  customer: CustomerRow | null;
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

export function CustomerDetailDialog({ customer, onOpenChange }: CustomerDetailDialogProps) {
  const query = useCustomer(customer?.id ?? '');
  const detail = customer ? query.data : undefined;

  return (
    <Dialog open={Boolean(customer)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="pr-8">{customer?.name ?? 'Customer details'}</DialogTitle>
          <DialogDescription>
            {customer ? `${customer.code} · ${customerKindLabel(customer.kind)}` : ''}
          </DialogDescription>
        </DialogHeader>

        {query.isError ? (
          <ErrorState
            title="Could not load customer details"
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
            <Skeleton height="4rem" />
          </div>
        ) : detail ? (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <DetailRow label="Phone" value={detail.phone} />
              <DetailRow
                label="Status"
                value={
                  <StatusBadge
                    status={detail.isActive ? 'ACTIVE' : 'INACTIVE'}
                    label={detail.isActive ? 'Active' : 'Inactive'}
                    tone={detail.isActive ? 'success' : 'danger'}
                  />
                }
              />
              <DetailRow label="Address" value={detail.address ?? '—'} />
              <DetailRow label="City" value={detail.city ?? '—'} />
              <DetailRow label="Email" value={detail.email ?? '—'} />
              <DetailRow
                label="Joined Date"
                value={<BsDate date={detail.joinedAt} format="YYYY-MM-DD" />}
              />
            </dl>

            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                Registered Vehicles
              </h3>
              {detail.vehicles.length === 0 ? (
                <p className="mt-2 rounded-lg bg-muted/60 px-4 py-4 text-xs text-muted-foreground">
                  No vehicles registered for this customer.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                  {detail.vehicles.map((vehicle) => (
                    <li key={vehicle.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-info-soft text-info-soft-foreground">
                        <Car aria-hidden="true" className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {vehicle.name}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {vehicle.code} · {vehicle.plateNumber}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
