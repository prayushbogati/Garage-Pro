'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, Eye, FileDown, FileText, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { ErrorState } from '@/components/shared/error-state';
import { FilterTabs } from '@/components/shared/filter-tabs';
import { MoneyText } from '@/components/shared/money-text';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { StatusBadge } from '@/components/shared/status-badge';
import { BsDate } from '@/components/shared/bs-date';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { formatAd, getInvoiceDueInfo } from '@/lib/format/date';
import {
  useExportJobStatus,
  useExportStatement,
  useInvoiceReceipt,
  useInvoiceServiceRequest,
  useInvoices,
} from '@/features/invoices/api/hooks';
import type { Invoice } from '@/features/invoices/schemas/invoice';
import { InvoiceDetail } from './invoice-detail';
import { InvoiceSummary } from './invoice-summary';

const PAGE_SIZE = 8;
const EXPORT_TIMEOUT_MS = 60_000;

type InvoiceStatusFilter = 'all' | 'paid' | 'pending' | 'disputed';

const FILTER_TABS: Array<{ value: InvoiceStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'pending', label: 'Pending' },
  { value: 'disputed', label: 'Disputed' },
];

function isStatusFilter(value: string | null): value is InvoiceStatusFilter {
  return value === 'all' || value === 'paid' || value === 'pending' || value === 'disputed';
}

function InvoiceStatusCell({ invoice }: { invoice: Invoice }) {
  if (
    invoice.status === 'PAID' ||
    invoice.status === 'DISPUTED' ||
    invoice.status === 'VOID' ||
    invoice.status === 'DRAFT'
  ) {
    return <StatusBadge status={invoice.status} />;
  }
  const due = getInvoiceDueInfo(invoice.dueDate);
  return (
    <StatusBadge
      status="ISSUED"
      label={due?.label ?? 'Pending'}
      tone={due?.tone === 'danger' ? 'danger' : 'warning'}
    />
  );
}

function InvoiceVehicleCell({ serviceRequestId }: { serviceRequestId: string }) {
  const { data, isPending } = useInvoiceServiceRequest(serviceRequestId);
  if (isPending) {
    return <span className="block h-4 w-24 animate-pulse rounded bg-muted" />;
  }
  const vehicle = data?.vehicle;
  if (!vehicle) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <span
      className="block min-w-[110px] max-w-[150px] text-[13px] font-semibold leading-5 text-foreground"
      title={`${vehicle.name} (${vehicle.plateNumber})`}
    >
      {vehicle.name}
    </span>
  );
}

function InvoiceServiceSummaryCell({
  serviceRequestId,
  invoice,
}: {
  serviceRequestId: string;
  invoice: Invoice;
}) {
  const { data, isPending } = useInvoiceServiceRequest(serviceRequestId);
  const fallback = invoice.items.map((item) => item.description).join(' + ');
  if (isPending && !fallback) {
    return <span className="block h-4 w-40 animate-pulse rounded bg-muted" />;
  }
  const text = (data?.title ?? fallback) || '—';
  return (
    <span className="block min-w-[190px] max-w-[260px] text-[13px] font-medium leading-5 text-foreground">
      {text}
    </span>
  );
}

export function InvoiceList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const statusParam = searchParams.get('status');
  const statusFilter: InvoiceStatusFilter = isStatusFilter(statusParam) ? statusParam : 'all';

  const [selectedInvoiceId, setSelectedInvoiceId] = React.useState<string | null>(null);
  const [pendingReceiptId, setPendingReceiptId] = React.useState<string | null>(null);

  const invoicesQuery = useInvoices({
    page,
    limit: PAGE_SIZE,
    order: 'desc',
    status: statusFilter,
  });
  const receiptMutation = useInvoiceReceipt();
  const exportMutation = useExportStatement();
  const [exportJobId, setExportJobId] = React.useState<string | null>(null);
  const exportJobQuery = useExportJobStatus(exportJobId);
  const handledJobRef = React.useRef<string | null>(null);

  // Poll the async statement export and open the signed download URL once ready.
  React.useEffect(() => {
    if (!exportJobId) return;
    const job = exportJobQuery.data;
    if (!job || handledJobRef.current === exportJobId) return;
    if (job.status === 'READY') {
      handledJobRef.current = exportJobId;
      if (job.downloadUrl) {
        window.open(job.downloadUrl, '_blank', 'noopener,noreferrer');
        toast({ title: 'Statement ready', description: 'Your statement download has started.' });
      } else {
        toast({
          title: 'Statement export failed',
          description: 'The download link could not be generated.',
          variant: 'destructive',
        });
      }
      setExportJobId(null);
    } else if (job.status === 'FAILED') {
      handledJobRef.current = exportJobId;
      toast({
        title: 'Statement export failed',
        description: job.error ?? 'Please try again.',
        variant: 'destructive',
      });
      setExportJobId(null);
    }
  }, [exportJobId, exportJobQuery.data, toast]);

  // Stop polling if the export never completes.
  React.useEffect(() => {
    if (!exportJobId) return;
    const timer = window.setTimeout(() => {
      handledJobRef.current = exportJobId;
      setExportJobId(null);
      toast({
        title: 'Statement export timed out',
        description: 'Please try again in a moment.',
        variant: 'destructive',
      });
    }, EXPORT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [exportJobId, toast]);

  function updateQuery(next: { status?: InvoiceStatusFilter; page?: number }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.status !== undefined) {
      if (next.status === 'all') params.delete('status');
      else params.set('status', next.status);
      params.delete('page');
    }
    if (next.page !== undefined) {
      if (next.page <= 1) params.delete('page');
      else params.set('page', String(next.page));
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  async function handleDownloadStatement() {
    try {
      const job = await exportMutation.mutateAsync();
      handledJobRef.current = null;
      setExportJobId(job.jobId);
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not export statement',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
    }
  }

  async function handleDownloadReceipt(invoiceId: string) {
    setPendingReceiptId(invoiceId);
    try {
      const result = await receiptMutation.mutateAsync(invoiceId);
      if (result.downloadUrl) {
        window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not download receipt',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
    } finally {
      setPendingReceiptId(null);
    }
  }

  const items = invoicesQuery.data?.data ?? [];
  const meta = invoicesQuery.data?.meta;
  const exporting = exportMutation.isPending || !!exportJobId;

  const columns: DataTableProps<Invoice>['columns'] = [
    {
      key: 'code',
      header: 'Invoice No.',
      render: (_v: unknown, row: Invoice) => (
        <button
          type="button"
          onClick={() => setSelectedInvoiceId(row.id)}
          className="whitespace-nowrap font-mono text-[13px] font-semibold text-teal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2"
          aria-label={`View invoice ${row.code}`}
        >
          #{row.code}
        </button>
      ),
    },
    {
      key: 'issuedAt',
      header: 'Date (BS / AD)',
      render: (_v: unknown, row: Invoice) => (
        <div className="whitespace-nowrap">
          <p className="text-[13px] font-semibold leading-5 text-foreground">
            <BsDate date={row.issuedAt} bs={row.issuedAtBs} format="D MMMM YYYY" />
          </p>
          <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
            {row.issuedAt ? formatAd(row.issuedAt) : '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (_v: unknown, row: Invoice) => (
        <InvoiceVehicleCell serviceRequestId={row.serviceRequest.id} />
      ),
    },
    {
      key: 'serviceSummary',
      header: 'Service Summary',
      render: (_v: unknown, row: Invoice) => (
        <InvoiceServiceSummaryCell serviceRequestId={row.serviceRequest.id} invoice={row} />
      ),
    },
    {
      key: 'total',
      header: 'Amount (NPR)',
      render: (_v: unknown, row: Invoice) => (
        <MoneyText amount={row.total} className="whitespace-nowrap text-[13px] font-semibold" />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_v: unknown, row: Invoice) => <InvoiceStatusCell invoice={row} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (_v: unknown, row: Invoice) => {
        const isPaid = row.status === 'PAID';
        const receiptPending = pendingReceiptId === row.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            {isPaid && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadReceipt(row.id)}
                  disabled={receiptPending}
                >
                  {receiptPending ? <Loader2 className="animate-spin" /> : <FileText />}
                  Receipt
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handleDownloadReceipt(row.id)}
                  disabled={receiptPending}
                  aria-label={`Download receipt for ${row.code}`}
                >
                  <Download />
                </Button>
              </>
            )}
            {/* Pay Now is hidden: online payment is deferred (approved deviation). */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setSelectedInvoiceId(row.id)}
              aria-label={`View invoice ${row.code}`}
            >
              <Eye />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices & Payments"
        description="Track billing records, settlement receipts, and pending invoices across your registered fleet."
      />

      <InvoiceSummary />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
        <FilterTabs
          tabs={FILTER_TABS}
          active={statusFilter}
          onChange={(value) => {
            const next = isStatusFilter(value) ? value : 'all';
            updateQuery({ status: next });
          }}
        />
        <Button variant="info" onClick={handleDownloadStatement} disabled={exporting}>
          {exporting ? <Loader2 className="animate-spin" /> : <FileDown />}
          {exporting ? 'Preparing Statement...' : 'Download Statement'}
        </Button>
      </div>

      {invoicesQuery.isError ? (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <ErrorState
            title="Could not load your invoices"
            description={getErrorMessage(invoicesQuery.error.code, invoicesQuery.error.message)}
            action={
              <Button variant="outline" size="sm" onClick={() => invoicesQuery.refetch()}>
                <RefreshCw />
                Try Again
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          loading={invoicesQuery.isPending}
          empty={!invoicesQuery.isPending && items.length === 0}
          emptyTitle={statusFilter === 'all' ? 'No invoices yet' : `No ${statusFilter} invoices`}
          emptyDescription={
            statusFilter === 'all'
              ? 'Invoices appear here once a completed service is billed.'
              : 'Try a different status filter to see your other invoices.'
          }
          rowKey={(row) => row.id}
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={PAGE_SIZE}
                total={meta.total}
                itemLabel="invoices"
                onPageChange={(nextPage) => updateQuery({ page: nextPage })}
              />
            ) : undefined
          }
        />
      )}

      <Dialog
        open={selectedInvoiceId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedInvoiceId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle className="sr-only">Invoice details</DialogTitle>
          {selectedInvoiceId && (
            <InvoiceDetail
              invoiceId={selectedInvoiceId}
              onClose={() => setSelectedInvoiceId(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
