'use client';

import * as React from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { MoneyText } from '@/components/shared/money-text';
import { StatusBadge } from '@/components/shared/status-badge';
import { BsDate } from '@/components/shared/bs-date';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { formatAd } from '@/lib/format/date';
import {
  useDisputeInvoice,
  useInvoiceDetail,
  useInvoiceReceipt,
} from '@/features/invoices/api/hooks';
import type { InvoicePayment } from '@/features/invoices/schemas/invoice';

interface InvoiceDetailProps {
  invoiceId: string;
  onClose?: () => void;
}

function openDownload(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function InvoiceDetail({ invoiceId, onClose }: InvoiceDetailProps) {
  const { toast } = useToast();
  const { data, isPending, isError, error, refetch } = useInvoiceDetail(invoiceId);
  const [disputeOpen, setDisputeOpen] = React.useState(false);
  const [disputeReason, setDisputeReason] = React.useState('');
  const disputeMutation = useDisputeInvoice();
  const receiptMutation = useInvoiceReceipt();

  if (isPending) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load invoice"
        description={getErrorMessage(
          error?.code,
          error?.message ?? 'The requested invoice could not be loaded.'
        )}
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw />
            Try Again
          </Button>
        }
      />
    );
  }

  const isPaid = data.status === 'PAID';
  const isDisputable = data.status === 'ISSUED' || data.status === 'DISPUTED';
  const hasBalance = Number.parseFloat(data.balance) > 0;

  async function handleDownloadReceipt() {
    try {
      const result = await receiptMutation.mutateAsync(invoiceId);
      if (result.downloadUrl) openDownload(result.downloadUrl);
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not download receipt',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
    }
  }

  async function handleDisputeSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disputeReason.trim()) return;
    try {
      await disputeMutation.mutateAsync({ id: invoiceId, input: { reason: disputeReason.trim() } });
      setDisputeOpen(false);
      setDisputeReason('');
      toast({ title: 'Invoice disputed', description: 'The workshop will review your dispute.' });
    } catch (err) {
      const normalised = normaliseError(err);
      toast({
        title: 'Could not submit dispute',
        description: getErrorMessage(normalised.code, normalised.message),
        variant: 'destructive',
      });
    }
  }

  const paymentColumns: DataTableProps<InvoicePayment>['columns'] = [
    {
      key: 'receivedAt',
      header: 'Date',
      render: (_v: unknown, row: InvoicePayment) => (
        <BsDate date={row.receivedAt} format="YYYY-MM-DD" />
      ),
    },
    {
      key: 'provider',
      header: 'Method',
      render: (_v: unknown, row: InvoicePayment) => (
        <span className="text-[13px] font-medium">{row.provider.replace(/_/g, ' ')}</span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (_v: unknown, row: InvoicePayment) => <MoneyText amount={row.amount} />,
    },
    {
      key: 'receiptNo',
      header: 'Receipt No.',
      render: (_v: unknown, row: InvoicePayment) => (
        <span className="font-mono text-xs">{row.receiptNo ?? '—'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-xl font-bold tracking-[-0.01em] text-foreground">
              #{data.code}
            </h2>
            <StatusBadge status={data.status} />
          </div>
          <p className="text-xs text-muted-foreground">
            Issued <BsDate date={data.issuedAt} bs={data.issuedAtBs} format="D MMMM YYYY" />
            {data.issuedAt ? ` · ${formatAd(data.issuedAt)}` : ''}
            {data.dueDate ? (
              <>
                {' '}
                · Due <BsDate date={data.dueDate} bs={data.dueDateBs} format="D MMMM YYYY" />
              </>
            ) : null}
          </p>
        </div>
        {data.disputeReason && (
          <p className="max-w-xs rounded-md bg-danger-soft px-3 py-2 text-xs leading-5 text-danger-soft-foreground">
            Dispute: {data.disputeReason}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <SummaryTile label="Total" amount={data.total} />
        <SummaryTile label="Paid" amount={data.paidAmount} />
        <SummaryTile label="Balance" amount={data.balance} destructive={hasBalance} />
        <SummaryTile label="Subtotal" amount={data.subtotal} />
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Line Items</h3>
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-table-head">
                  <th className="px-4 py-2.5 text-left font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                    Description
                  </th>
                  <th className="px-4 py-2.5 text-right font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                    Qty
                  </th>
                  <th className="px-4 py-2.5 text-right font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                    Unit Price
                  </th>
                  <th className="px-4 py-2.5 text-right font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                    Line Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5">
                      <p className="text-[13px] font-medium text-foreground">{item.description}</p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                        {item.kind}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[13px]">
                      {item.quantity}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <MoneyText amount={item.unitPrice} className="text-[13px]" />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <MoneyText amount={item.lineTotal} className="text-[13px] font-semibold" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {data.payments.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Payments</h3>
          <DataTable
            columns={paymentColumns}
            data={data.payments}
            rowKey={(row) => row.id}
            className="rounded-lg shadow-none"
          />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        {isPaid && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadReceipt}
              disabled={receiptMutation.isPending}
            >
              <FileText />
              Receipt
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={handleDownloadReceipt}
              disabled={receiptMutation.isPending}
              aria-label="Download receipt"
            >
              <Download />
            </Button>
          </>
        )}
        {isDisputable && hasBalance && (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setDisputeOpen(true)}
          >
            Dispute Invoice
          </Button>
        )}
        {onClose && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onClose}>
            Close
          </Button>
        )}
      </div>

      <Dialog open={disputeOpen} onOpenChange={setDisputeOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Dispute Invoice</DialogTitle>
            <DialogDescription>Explain why you are disputing this invoice.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleDisputeSubmit} className="space-y-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="dispute-reason">Reason</Label>
              <Input
                id="dispute-reason"
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Explain the dispute..."
                disabled={disputeMutation.isPending}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDisputeOpen(false)}
                disabled={disputeMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={disputeMutation.isPending || !disputeReason.trim()}>
                {disputeMutation.isPending ? 'Submitting...' : 'Submit Dispute'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryTile({
  label,
  amount,
  destructive = false,
}: {
  label: string;
  amount: string;
  destructive?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface/60 px-3.5 py-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5">
        <MoneyText
          amount={amount}
          className={`text-[17px] font-bold ${destructive ? 'text-destructive' : 'text-foreground'}`}
        />
      </p>
    </div>
  );
}

export function EmptyInvoiceDetail() {
  return (
    <EmptyState
      title="Select an invoice"
      description="Choose an invoice from the list to view its line items and payments."
    />
  );
}
