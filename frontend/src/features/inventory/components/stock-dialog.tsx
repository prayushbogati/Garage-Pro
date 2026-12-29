'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownToLine, History, Loader2, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BsDate } from '@/components/shared/bs-date';
import { DataTable, type DataTableProps } from '@/components/shared/data-table';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { MoneyText } from '@/components/shared/money-text';
import { Pagination } from '@/components/shared/pagination';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import {
  useActiveVendorOptions,
  useAdjustStock,
  useReceiveStock,
  useStockMovements,
  useWriteOffStock,
} from '../api/hooks';
import {
  MOVEMENT_TYPE_LABELS,
  adjustStockFormSchema,
  receiveStockFormSchema,
  writeOffStockFormSchema,
  type AdjustStockFormInput,
  type InventoryItem,
  type ReceiveStockFormInput,
  type StockMovement,
  type WriteOffStockFormInput,
} from '../schemas/inventory';

type StockTab = 'receive' | 'adjust' | 'write-off' | 'history';

interface StockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
}

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';
const NO_VENDOR = 'none';
const HISTORY_PAGE_SIZE = 5;

const TABS: Array<{ value: StockTab; label: string; icon: React.ReactNode }> = [
  { value: 'receive', label: 'Receive', icon: <ArrowDownToLine className="h-3.5 w-3.5" /> },
  { value: 'adjust', label: 'Adjust', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
  { value: 'write-off', label: 'Write-off', icon: <Trash2 className="h-3.5 w-3.5" /> },
  { value: 'history', label: 'History', icon: <History className="h-3.5 w-3.5" /> },
];

function fieldError(message?: string) {
  return message ? <p className="text-xs leading-4 text-destructive">{message}</p> : null;
}

function FormErrorView({ error }: { error: { message: string; requestId?: string } | null }) {
  if (!error) return null;
  return <FormErrorBanner message={error.message} requestId={error.requestId} />;
}

export function StockDialog({ open, onOpenChange, item }: StockDialogProps) {
  const [tab, setTab] = React.useState<StockTab>('receive');
  const [current, setCurrent] = React.useState<InventoryItem | null>(item);

  React.useEffect(() => {
    setCurrent(item);
  }, [item]);

  React.useEffect(() => {
    if (open) setTab('receive');
  }, [open, item?.id]);

  const active = current ?? item;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[660px]">
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="pr-8 text-[20px] font-bold leading-tight tracking-[-0.01em]">
            Manage Stock
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            {active ? `${active.name} · Product stock ledger` : 'Product stock ledger'}
          </DialogDescription>
        </DialogHeader>

        {active && (
          <>
            <div className="grid gap-3 rounded-xl border border-border bg-secondary/30 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Current Stock
                </p>
                <p className="mt-1 font-mono text-xl font-bold leading-none text-foreground">
                  {active.stockQty ?? 0}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Low Stock Threshold
                </p>
                <p className="mt-1 font-mono text-xl font-bold leading-none text-foreground">
                  {active.lowStockQty ?? 5}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  Stock Status
                </p>
                <div className="mt-1.5">
                  <StatusBadge status={active.stockStatus ?? 'OUT_OF_STOCK'} />
                </div>
              </div>
            </div>

            <div className="inline-flex w-full max-w-full flex-wrap items-center gap-1 rounded-lg bg-secondary/70 p-1">
              {TABS.map((entry) => {
                const isActive = tab === entry.value;
                return (
                  <button
                    key={entry.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setTab(entry.value)}
                    className={cn(
                      'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1',
                      isActive
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
                    )}
                  >
                    {entry.icon}
                    {entry.label}
                  </button>
                );
              })}
            </div>

            {tab === 'receive' && <ReceiveForm item={active} open={open} onUpdated={setCurrent} />}
            {tab === 'adjust' && <AdjustForm item={active} onUpdated={setCurrent} />}
            {tab === 'write-off' && <WriteOffForm item={active} onUpdated={setCurrent} />}
            {tab === 'history' && <MovementHistory item={active} open={open} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReceiveForm({
  item,
  open,
  onUpdated,
}: {
  item: InventoryItem;
  open: boolean;
  onUpdated: (item: InventoryItem) => void;
}) {
  const { toast } = useToast();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  const receiveMutation = useReceiveStock(item.id);
  const vendorsQuery = useActiveVendorOptions(open);
  const vendors = vendorsQuery.data?.data ?? [];

  const form = useForm<ReceiveStockFormInput>({
    resolver: zodResolver(receiveStockFormSchema),
    defaultValues: { quantity: '', vendorId: '', unitCost: '', reference: '' },
  });

  const selectedVendor = form.watch('vendorId');
  const vendorValue =
    selectedVendor && vendors.some((v) => v.id === selectedVendor) ? selectedVendor : NO_VENDOR;

  React.useEffect(() => {
    setFormError(null);
    form.reset({ quantity: '', vendorId: '', unitCost: '', reference: '' });
  }, [item.id, form]);

  async function onSubmit(values: ReceiveStockFormInput) {
    setFormError(null);
    try {
      const saved = await receiveMutation.mutateAsync({
        quantity: Number(values.quantity),
        ...(values.vendorId ? { vendorId: values.vendorId } : {}),
        ...(values.unitCost.trim() !== '' ? { unitCost: Number(values.unitCost) } : {}),
        ...(values.reference.trim() !== '' ? { reference: values.reference.trim() } : {}),
      });
      onUpdated(saved);
      form.reset({ quantity: '', vendorId: '', unitCost: '', reference: '' });
      toast({
        title: 'Stock received',
        description: `${saved.name} now has ${saved.stockQty ?? 0} units in stock.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      if (
        (error.action === 'form-field' || error.code === 'VALIDATION_FAILED') &&
        error.details?.length
      ) {
        const allowed: string[] = ['quantity', 'vendorId', 'unitCost', 'reference'];
        error.details.forEach((detail) => {
          if (allowed.includes(detail.field)) {
            form.setError(detail.field as FieldPath<ReceiveStockFormInput>, {
              type: 'server',
              message: detail.message,
            });
          }
        });
        return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  const errors = form.formState.errors;
  const pending = receiveMutation.isPending;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormErrorView error={formError} />
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="receive-quantity" className={LABEL_CLASS}>
            Quantity Received <span className="text-primary">*</span>
          </Label>
          <Input
            id="receive-quantity"
            {...form.register('quantity')}
            inputMode="numeric"
            placeholder="e.g. 20"
            className="h-11"
            aria-invalid={Boolean(errors.quantity)}
          />
          {fieldError(errors.quantity?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="receive-vendor" className={LABEL_CLASS}>
            Vendor (Optional)
          </Label>
          <Select
            value={vendorValue}
            onValueChange={(value) =>
              form.setValue('vendorId', value === NO_VENDOR ? '' : value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            disabled={pending}
          >
            <SelectTrigger id="receive-vendor" className="h-11">
              <SelectValue
                placeholder={vendorsQuery.isPending ? 'Loading vendors…' : 'No vendor'}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
              {vendors.map((vendor) => (
                <SelectItem key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldError(errors.vendorId?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="receive-unit-cost" className={LABEL_CLASS}>
            Unit Cost (Rs., Optional)
          </Label>
          <Input
            id="receive-unit-cost"
            {...form.register('unitCost')}
            inputMode="decimal"
            placeholder="e.g. 1200"
            className="h-11"
            aria-invalid={Boolean(errors.unitCost)}
          />
          {fieldError(errors.unitCost?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="receive-reference" className={LABEL_CLASS}>
            Reference (Optional)
          </Label>
          <Input
            id="receive-reference"
            {...form.register('reference')}
            placeholder="Vendor bill / challan no."
            className="h-11"
            aria-invalid={Boolean(errors.reference)}
          />
          {fieldError(errors.reference?.message)}
        </div>
      </div>
      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          variant="info"
          disabled={pending}
          className="h-10 rounded-lg px-5 text-sm font-semibold"
        >
          {pending ? <Loader2 className="animate-spin" /> : <ArrowDownToLine />}
          {pending ? 'Receiving...' : 'Receive Stock'}
        </Button>
      </div>
    </form>
  );
}

function AdjustForm({
  item,
  onUpdated,
}: {
  item: InventoryItem;
  onUpdated: (item: InventoryItem) => void;
}) {
  const { toast } = useToast();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  const adjustMutation = useAdjustStock(item.id);

  const form = useForm<AdjustStockFormInput>({
    resolver: zodResolver(adjustStockFormSchema),
    defaultValues: { newCountedQuantity: '', reason: '' },
  });

  React.useEffect(() => {
    setFormError(null);
    form.reset({ newCountedQuantity: String(item.stockQty ?? 0), reason: '' });
  }, [item.id, item.stockQty, form]);

  async function onSubmit(values: AdjustStockFormInput) {
    setFormError(null);
    try {
      const saved = await adjustMutation.mutateAsync({
        newCountedQuantity: Number(values.newCountedQuantity),
        reason: values.reason.trim(),
      });
      onUpdated(saved);
      form.reset({ newCountedQuantity: String(saved.stockQty ?? 0), reason: '' });
      toast({
        title: 'Stock adjusted',
        description: `${saved.name} now has ${saved.stockQty ?? 0} units after stock-take.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      if (
        (error.action === 'form-field' || error.code === 'VALIDATION_FAILED') &&
        error.details?.length
      ) {
        error.details.forEach((detail) => {
          if (detail.field === 'newCountedQuantity' || detail.field === 'reason') {
            form.setError(detail.field as FieldPath<AdjustStockFormInput>, {
              type: 'server',
              message: detail.message,
            });
          }
        });
        return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  const errors = form.formState.errors;
  const pending = adjustMutation.isPending;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormErrorView error={formError} />
      <p className="text-xs leading-5 text-muted-foreground">
        Enter the physical counted quantity. The ledger records the difference as an adjustment
        against the current balance of{' '}
        <span className="font-mono font-semibold text-foreground">{item.stockQty ?? 0}</span>.
      </p>
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="adjust-counted" className={LABEL_CLASS}>
            New Counted Quantity <span className="text-primary">*</span>
          </Label>
          <Input
            id="adjust-counted"
            {...form.register('newCountedQuantity')}
            inputMode="numeric"
            placeholder="e.g. 17"
            className="h-11"
            aria-invalid={Boolean(errors.newCountedQuantity)}
          />
          {fieldError(errors.newCountedQuantity?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="adjust-reason" className={LABEL_CLASS}>
            Reason <span className="text-primary">*</span>
          </Label>
          <Input
            id="adjust-reason"
            {...form.register('reason')}
            placeholder="e.g. stock-take"
            className="h-11"
            aria-invalid={Boolean(errors.reason)}
          />
          {fieldError(errors.reason?.message)}
        </div>
      </div>
      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          variant="info"
          disabled={pending}
          className="h-10 rounded-lg px-5 text-sm font-semibold"
        >
          {pending ? <Loader2 className="animate-spin" /> : <SlidersHorizontal />}
          {pending ? 'Adjusting...' : 'Apply Adjustment'}
        </Button>
      </div>
    </form>
  );
}

function WriteOffForm({
  item,
  onUpdated,
}: {
  item: InventoryItem;
  onUpdated: (item: InventoryItem) => void;
}) {
  const { toast } = useToast();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  const writeOffMutation = useWriteOffStock(item.id);

  const form = useForm<WriteOffStockFormInput>({
    resolver: zodResolver(writeOffStockFormSchema),
    defaultValues: { quantity: '', reason: '' },
  });

  React.useEffect(() => {
    setFormError(null);
    form.reset({ quantity: '', reason: '' });
  }, [item.id, form]);

  async function onSubmit(values: WriteOffStockFormInput) {
    setFormError(null);
    try {
      const saved = await writeOffMutation.mutateAsync({
        quantity: Number(values.quantity),
        reason: values.reason.trim(),
      });
      onUpdated(saved);
      form.reset({ quantity: '', reason: '' });
      toast({
        title: 'Stock written off',
        description: `${saved.name} now has ${saved.stockQty ?? 0} units in stock.`,
      });
    } catch (err) {
      const error = normaliseError(err);
      if (
        (error.action === 'form-field' || error.code === 'VALIDATION_FAILED') &&
        error.details?.length
      ) {
        error.details.forEach((detail) => {
          if (detail.field === 'quantity' || detail.field === 'reason') {
            form.setError(detail.field as FieldPath<WriteOffStockFormInput>, {
              type: 'server',
              message: detail.message,
            });
          }
        });
        return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  const errors = form.formState.errors;
  const pending = writeOffMutation.isPending;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormErrorView error={formError} />
      <p className="text-xs leading-5 text-muted-foreground">
        Write off damaged, expired, or lost units. Available in stock:{' '}
        <span className="font-mono font-semibold text-foreground">{item.stockQty ?? 0}</span>.
      </p>
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="writeoff-quantity" className={LABEL_CLASS}>
            Quantity <span className="text-primary">*</span>
          </Label>
          <Input
            id="writeoff-quantity"
            {...form.register('quantity')}
            inputMode="numeric"
            placeholder="e.g. 2"
            className="h-11"
            aria-invalid={Boolean(errors.quantity)}
          />
          {fieldError(errors.quantity?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="writeoff-reason" className={LABEL_CLASS}>
            Reason <span className="text-primary">*</span>
          </Label>
          <Input
            id="writeoff-reason"
            {...form.register('reason')}
            placeholder="e.g. damaged in storage"
            className="h-11"
            aria-invalid={Boolean(errors.reason)}
          />
          {fieldError(errors.reason?.message)}
        </div>
      </div>
      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          variant="destructive"
          disabled={pending}
          className="h-10 rounded-lg px-5 text-sm font-semibold"
        >
          {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
          {pending ? 'Writing off...' : 'Write Off Stock'}
        </Button>
      </div>
    </form>
  );
}

function MovementHistory({ item, open }: { item: InventoryItem; open: boolean }) {
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [item.id]);

  const movementsQuery = useStockMovements(item.id, page, HISTORY_PAGE_SIZE, open);
  const movements = movementsQuery.data?.data ?? [];
  const meta = movementsQuery.data?.meta;

  const columns: DataTableProps<StockMovement>['columns'] = [
    {
      key: 'type',
      header: 'Type',
      render: (_v: unknown, row: StockMovement) => (
        <span className="whitespace-nowrap text-xs font-semibold text-foreground">
          {MOVEMENT_TYPE_LABELS[row.type] ?? row.type}
        </span>
      ),
    },
    {
      key: 'quantityDelta',
      header: 'Change',
      render: (_v: unknown, row: StockMovement) => (
        <span
          className={cn(
            'whitespace-nowrap font-mono text-xs font-bold',
            row.quantityDelta > 0 ? 'text-success' : 'text-destructive'
          )}
        >
          {row.quantityDelta > 0 ? `+${row.quantityDelta}` : row.quantityDelta}
        </span>
      ),
    },
    {
      key: 'balanceAfter',
      header: 'Balance',
      render: (_v: unknown, row: StockMovement) => (
        <span className="font-mono text-xs font-semibold text-foreground">{row.balanceAfter}</span>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (_v: unknown, row: StockMovement) => (
        <div className="min-w-[120px] text-[11px] leading-4 text-muted-foreground">
          {row.reason && <p className="text-foreground/80">{row.reason}</p>}
          {row.reference && <p>Ref: {row.reference}</p>}
          {row.unitCost && (
            <p>
              Cost: <MoneyText amount={row.unitCost} />
            </p>
          )}
          {!row.reason && !row.reference && !row.unitCost && <span>—</span>}
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Date',
      render: (_v: unknown, row: StockMovement) => (
        <BsDate
          date={row.createdAt}
          format="D MMMM YYYY"
          className="whitespace-nowrap text-xs text-foreground/80"
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {movementsQuery.isError ? (
        <FormErrorView
          error={{
            message: getErrorMessage(movementsQuery.error.code, movementsQuery.error.message),
            requestId: movementsQuery.error.requestId,
          }}
        />
      ) : (
        <DataTable<StockMovement>
          columns={columns}
          data={movements}
          loading={movementsQuery.isPending}
          rowKey={(row) => row.id}
          emptyTitle="No stock movements yet"
          emptyDescription="Receipts, usage, adjustments, and write-offs will appear here."
          footer={
            meta && meta.total > 0 ? (
              <Pagination
                embedded
                page={page}
                pageSize={HISTORY_PAGE_SIZE}
                total={meta.total}
                itemLabel="movements"
                onPageChange={setPage}
              />
            ) : undefined
          }
        />
      )}
    </div>
  );
}
