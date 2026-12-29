'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { ErrorState } from '@/components/shared/error-state';
import {
  ServiceRequestTable,
  type ServiceRequestTableRow,
} from '@/components/shared/service-request-table';
import { BsDate } from '@/components/shared/bs-date';
import {
  useCompletedServiceStats,
  useHistoryBillingSummary,
  useHistoryVehicles,
  useServiceHistory,
} from '@/features/service-history/api/hooks';
import { formatMoney } from '@/lib/format/money';
import { getErrorMessage } from '@/lib/api/errors';

const PAGE_SIZE = 9;

function SummarySkeleton() {
  return (
    <div className="grid gap-0 divide-y divide-border rounded-xl border border-border bg-card shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 p-5">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="h-6 w-32 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function ServiceDetails() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const historyQuery = useServiceHistory({ page, limit: PAGE_SIZE, order: 'desc' });
  const completedStatsQuery = useCompletedServiceStats();
  const billingSummaryQuery = useHistoryBillingSummary();
  const vehiclesQuery = useHistoryVehicles();

  const vehicleTypes = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const vehicle of vehiclesQuery.data?.data ?? []) {
      map.set(vehicle.id, vehicle.type);
    }
    return map;
  }, [vehiclesQuery.data]);

  const rows: ServiceRequestTableRow[] = React.useMemo(() => {
    return (historyQuery.data?.data ?? []).map((request) => ({
      id: request.id,
      code: request.code,
      title: request.title,
      status: request.status,
      displayStatus: request.displayStatus,
      requestedAt: request.requestedAt,
      completedAt: request.completedAt,
      vehicle: request.vehicle
        ? {
            id: request.vehicle.id,
            code: request.vehicle.code,
            name: request.vehicle.name,
            type: vehicleTypes.get(request.vehicle.id) ?? null,
          }
        : null,
      mechanic: request.mechanic ? { name: request.mechanic.name } : null,
    }));
  }, [historyQuery.data, vehicleTypes]);

  const meta = historyQuery.data?.meta;
  const completedCount = completedStatsQuery.data?.meta.total;
  const lastCompletedAt = completedStatsQuery.data?.data[0]?.completedAt ?? null;
  const billing = billingSummaryQuery.data;

  function handlePageChange(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) {
      params.delete('page');
    } else {
      params.set('page', String(nextPage));
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const statsLoading = completedStatsQuery.isPending || billingSummaryQuery.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Details"
        description="Past jobs, inspection notes, replaced parts, and invoices completed on your registered vehicles."
        action={
          <Button
            variant="outline"
            disabled
            title="PDF export is not available yet"
            aria-label="Export History (PDF) — not available yet"
          >
            <Download />
            Export History (PDF)
          </Button>
        }
      />

      {statsLoading ? (
        <SummarySkeleton />
      ) : (
        <div className="grid gap-0 divide-y divide-border rounded-xl border border-border bg-card shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="text-[13px] font-medium text-muted-foreground">Total Services</p>
            <p className="mt-2 text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">
              {completedCount ?? 0} Completed
            </p>
          </div>
          <div className="p-5">
            <p className="text-[13px] font-medium text-muted-foreground">
              Total Spent (FY {billing?.fiscalYear ?? '—'})
            </p>
            <p className="mt-2 font-mono text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">
              {billing ? formatMoney(billing.annualBilled) : '—'}
            </p>
          </div>
          <div className="p-5">
            <p className="text-[13px] font-medium text-muted-foreground">Last Serviced</p>
            <p className="mt-2 text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">
              <BsDate date={lastCompletedAt} format="D MMMM YYYY" />
            </p>
          </div>
        </div>
      )}

      {historyQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load your service history"
            description={getErrorMessage(historyQuery.error.code, historyQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => historyQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <ServiceRequestTable
          rows={rows}
          loading={historyQuery.isPending}
          emptyTitle="No service history yet"
          emptyDescription="Completed and ongoing services will appear here once you request one."
          emptyAction={
            <Button asChild variant="info" size="sm">
              <Link href="/customer/request-service">Request Service</Link>
            </Button>
          }
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={PAGE_SIZE}
                total={meta.total}
                itemLabel="service requests"
                onPageChange={handlePageChange}
              />
            ) : undefined
          }
        />
      )}
    </div>
  );
}

export default ServiceDetails;
