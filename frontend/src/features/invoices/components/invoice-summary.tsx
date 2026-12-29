'use client';

import * as React from 'react';
import { BadgeCheck, ReceiptText, RefreshCw, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/shared/stat-card';
import { useInvoiceSummary } from '@/features/invoices/api/hooks';
import { getErrorMessage } from '@/lib/api/errors';

const ACCEPTED_PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'eSewa', 'Khalti', 'Fonepay'];

export function InvoiceSummary() {
  const { data, isPending, isError, error, refetch } = useInvoiceSummary();

  if (isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[118px] animate-pulse rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="h-3 w-28 rounded bg-muted" />
            <div className="mt-4 h-7 w-32 rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
        <p className="text-sm text-muted-foreground">
          {isError
            ? getErrorMessage(error?.code, error?.message ?? 'Unable to load invoice summary.')
            : 'Unable to load invoice summary.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Settled Payments"
        value={data.settled}
        valueFormat="money"
        icon={<BadgeCheck />}
        iconTone="success"
      />
      <StatCard
        title="Pending Balance"
        value={data.pendingBalance}
        valueFormat="money"
        icon={<Wallet />}
        iconTone="brand"
      />
      <StatCard
        title="Annual Billed Gross"
        value={data.annualBilled}
        valueFormat="money"
        icon={<ReceiptText />}
        iconTone="info"
      />
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h3 className="font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.08em] text-muted-foreground">
          Accepted Payment Methods
        </h3>
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {ACCEPTED_PAYMENT_METHODS.map((method) => (
            <span
              key={method}
              className="inline-flex items-center whitespace-nowrap rounded-md bg-secondary px-2 py-1 text-[11px] font-medium leading-none text-foreground/80"
            >
              {method}
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-4 text-muted-foreground">
          Online payment is not available yet. Payments are recorded at the workshop.
        </p>
      </div>
    </div>
  );
}
