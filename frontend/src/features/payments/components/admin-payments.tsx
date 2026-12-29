'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, Loader2, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BsDate } from '@/components/shared/bs-date';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { MoneyText } from '@/components/shared/money-text';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SearchInput } from '@/components/shared/search-input';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import {
  useAdminPayments,
  useExportJobStatus,
  useExportLedger,
  usePaymentServiceRequest,
} from '../api/hooks';
import {
  getPaymentStatusDisplay,
  type PaymentInvoice,
  type PaymentStatusFilter,
} from '../schemas/payment';
import { IssuePaymentDialog } from './issue-payment-dialog';
import { RecordPaymentDialog } from './record-payment-dialog';

const PAGE_SIZE = 6;
const EXPORT_TIMEOUT_MS = 60_000;

function isStatusFilter(value: string | null): value is PaymentStatusFilter {
  return value === 'all' || value === 'paid' || value === 'pending' || value === 'disputed';
}

function VehicleCell({
  serviceRequestId,
  fallbackCode,
}: {
  serviceRequestId: string | null | undefined;
  fallbackCode: string;
}) {
  const query = usePaymentServiceRequest(serviceRequestId);

  if (!serviceRequestId) {
    return <span className="font-mono text-xs text-muted-foreground">{fallbackCode}</span>;
  }

  if (query.isPending) {
    return (
      <div className="space-y-1.5" aria-label="Loading vehicle">
        <div className="h-3 w-24 animate-pulse rounded bg-muted" />
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  const vehicle = query.data?.vehicle;
  if (query.isError || !vehicle) {
    return <span className="font-mono text-xs text-muted-foreground">{fallbackCode}</span>;
  }

  return (
    <div className="min-w-[180px]">
      <p className="whitespace-nowrap text-xs leading-5">
        <span className="font-mono font-semibold text-foreground">{vehicle.code}</span>
        <span className="mx-1 text-muted-foreground">·</span>
        <span className="font-mono text-foreground/80">{vehicle.plateNumber}</span>
      </p>
      <p className="mt-0.5 line-clamp-1 text-[11px] leading-4 text-muted-foreground">
        {vehicle.name}
      </p>
    </div>
  );
}

function ServiceCell({
  serviceRequestId,
  fallbackCode,
}: {
  serviceRequestId: string | null | undefined;
  fallbackCode: string;
}) {
  const query = usePaymentServiceRequest(serviceRequestId);

  if (query.isPending) {
    return (
      <div className="space-y-1.5" aria-label="Loading service">
        <div className="h-3 w-40 animate-pulse rounded bg-muted" />
        <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return <span className="font-mono text-xs text-muted-foreground">{fallbackCode}</span>;
  }

  return (
    <div className="min-w-[180px] max-w-[280px]">
      <p className="text-[13px] font-semibold leading-5 text-foreground">{query.data.title}</p>
      <p className="mt-0.5 font-mono text-[11px] leading-4 text-muted-foreground">
        {query.data.code}
      </p>
    </div>
  );
}

function ExportLedgerButton() {
  const { toast } = useToast();
  const exportMutation = useExportLedger();
  const [jobId, setJobId] = React.useState<string | null>(null);
  const [stopped, setStopped] = React.useState(false);
  const statusQuery = useExportJobStatus(jobId, stopped);
  const notifiedRef = React.useRef<string | null>(null);

  const polling = jobId !== null && !stopped;

  React.useEffect(() => {
    if (!jobId) return;
    const timer = setTimeout(() => {
      setStopped(true);
      setJobId(null);
      toast({
        title: 'Export is taking longer than expected',
        description: 'Please try exporting the ledger again in a moment.',
        variant: 'destructive',
      });
    }, EXPORT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [jobId, toast]);

  React.useEffect(() => {
    if (!jobId || notifiedRef.current === jobId) return;
    const status = statusQuery.data?.status;
    if (status === 'READY') {
      notifiedRef.current = jobId;
      const url = statusQuery.data?.downloadUrl;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        toast({
          title: 'Ledger export ready',
          description: 'Your payment ledger download has started.',
        });
      } else {
        toast({
          title: 'Ledger export ready',
          description: 'The download link is unavailable. Please try again.',
          variant: 'destructive',
        });
      }
      setJobId(null);
    } else if (status === 'FAILED') {
      notifiedRef.current = jobId;
      toast({
        title: 'Export failed',
        description: statusQuery.data?.error || 'The ledger export could not be generated.',
        variant: 'destructive',
      });
      setJobId(null);
    }
  }, [jobId, statusQuery.data, toast]);

  React.useEffect(() => {
    if (!jobId || notifiedRef.current === jobId) return;
    if (statusQuery.isError) {
      notifiedRef.current = jobId;
      toast({
        title: 'Export status unavailable',
        description: getErrorMessage(statusQuery.error.code, statusQuery.error.message),
        variant: 'destructive',
      });
      setJobId(null);
    }
  }, [jobId, statusQuery.isError, statusQuery.error, toast]);

  async function handleExport() {
    if (polling || exportMutation.isPending) return;
    setStopped(false);
    notifiedRef.current = null;
    try {
      const job = await exportMutation.mutateAsync();
      setJobId(job.jobId);
    } catch (err) {
      const error = normaliseError(err);
      toast({
        title: 'Could not start export',
        description: getErrorMessage(error.code, error.message),
        variant: 'destructive',
      });
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleExport}
      disabled={polling || exportMutation.isPending}
      className="h-11 rounded-xl px-4"
    >
      {polling || exportMutation.isPending ? <Loader2 className="animate-spin" /> : <Download />}
      {polling ? 'Preparing...' : 'Export Ledger'}
    </Button>
  );
}

export function AdminPayments() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const search = searchParams.get('search') ?? '';
  const statusParam = searchParams.get('status');
  const status: PaymentStatusFilter = isStatusFilter(statusParam) ? statusParam : 'all';

  const [issueTarget, setIssueTarget] = React.useState<PaymentInvoice | null>(null);
  const [paymentTarget, setPaymentTarget] = React.useState<PaymentInvoice | null>(null);

  const paymentsQuery = useAdminPayments({
    page,
    limit: PAGE_SIZE,
    status,
    ...(search ? { search } : {}),
  });

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') params.delete(key);
      else params.set(key, value);
    });
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleSearchChange(value: string) {
    updateParams({ search: value.trim() || null, page: null });
  }

  function handleStatusChange(value: string) {
    const next: PaymentStatusFilter = isStatusFilter(value) ? value : 'all';
    updateParams({ status: next === 'all' ? null : next, page: null });
  }

  function handlePageChange(nextPage: number) {
    updateParams({ page: nextPage > 1 ? String(nextPage) : null });
  }

  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;

  const columns: DataTableProps<PaymentInvoice>['columns'] = [
    {
      key: 'sn',
      header: 'SN',
      className: 'w-[56px]',
      render: (_v: unknown, row: PaymentInvoice) => {
        const index = payments.findIndex((entry) => entry.id === row.id);
        const serial = index >= 0 ? (page - 1) * PAGE_SIZE + index + 1 : 0;
        return <span className="font-mono text-xs text-muted-foreground">{serial}</span>;
      },
    },
    {
      key: 'issuedAt',
      header: 'Date',
      render: (_v: unknown, row: PaymentInvoice) => (
        <div className="min-w-[92px] max-w-[110px]">
          <BsDate
            date={row.issuedAt}
            bs={row.issuedAtBs}
            format="D MMMM YYYY"
            className="block text-xs font-semibold leading-5 text-foreground"
          />
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (_v: unknown, row: PaymentInvoice) => (
        <VehicleCell
          serviceRequestId={row.serviceRequest?.id}
          fallbackCode={row.serviceRequest?.code ?? '—'}
        />
      ),
    },
    {
      key: 'service',
      header: 'Service',
      render: (_v: unknown, row: PaymentInvoice) => (
        <ServiceCell
          serviceRequestId={row.serviceRequest?.id}
          fallbackCode={row.serviceRequest?.code ?? '—'}
        />
      ),
    },
    {
      key: 'total',
      header: 'Amount',
      render: (_v: unknown, row: PaymentInvoice) => (
        <MoneyText
          amount={row.total}
          className="whitespace-nowrap text-[15px] font-bold leading-tight text-foreground"
        />
      ),
    },
    {
      key: 'status',
      header: 'Payment Status',
      render: (_v: unknown, row: PaymentInvoice) => {
        const display = getPaymentStatusDisplay(row.status);
        return (
          <div className="flex flex-col items-start gap-2">
            <StatusBadge status={row.status} label={display.label} tone={display.tone} />
            {row.status === 'DRAFT' && (
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => setIssueTarget(row)}
                className="h-8 rounded-lg px-3 text-xs font-semibold"
              >
                <Send />
                Req. Payment
              </Button>
            )}
            {(row.status === 'ISSUED' || row.status === 'DISPUTED') && (
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => setPaymentTarget(row)}
                className="h-8 rounded-lg px-3 text-xs font-semibold"
              >
                Record Payment
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const hasSearch = search.trim().length > 0;
  const hasFilter = status !== 'all';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description="Review completed customer service tasks, billed totals, and collect or request pending settlements."
        action={<ExportLedgerButton />}
      />

      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder="Search invoice, job or customer code..."
            className="w-full lg:max-w-[430px]"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Select value={status} onValueChange={handleStatusChange}>
              <SelectTrigger className="h-10 w-[170px]" aria-label="Filter by payment status">
                <SelectValue placeholder="Status: All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Status: All</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="pending">Unpaid</SelectItem>
                <SelectItem value="disputed">Disputed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {paymentsQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load payments"
            description={getErrorMessage(paymentsQuery.error.code, paymentsQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => paymentsQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable<PaymentInvoice>
          columns={columns}
          data={payments}
          loading={paymentsQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle={hasSearch || hasFilter ? 'No matching payments' : 'No payments yet'}
          emptyDescription={
            hasSearch || hasFilter
              ? 'Try a different search term or payment status filter.'
              : 'Invoices created from completed service tasks will appear here.'
          }
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={PAGE_SIZE}
                total={meta.total}
                itemLabel="completed tasks"
                onPageChange={handlePageChange}
              />
            ) : undefined
          }
        />
      )}

      <IssuePaymentDialog
        open={issueTarget !== null}
        onOpenChange={(open) => {
          if (!open) setIssueTarget(null);
        }}
        invoice={issueTarget}
      />

      <RecordPaymentDialog
        open={paymentTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentTarget(null);
        }}
        invoice={paymentTarget}
      />
    </div>
  );
}
