'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Wallet } from 'lucide-react';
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
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { MoneyText } from '@/components/shared/money-text';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { useRecordPayment } from '../api/hooks';
import {
  PAYMENT_METHOD_OPTIONS,
  recordPaymentFormSchema,
  type PaymentInvoice,
  type PaymentMethod,
  type RecordPaymentFormInput,
  type RecordPaymentInput,
} from '../schemas/payment';

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: PaymentInvoice | null;
}

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

function fieldError(message?: string) {
  return message ? <p className="text-xs leading-4 text-destructive">{message}</p> : null;
}

function todayInputValue(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function RecordPaymentDialog({ open, onOpenChange, invoice }: RecordPaymentDialogProps) {
  const { toast } = useToast();
  const recordMutation = useRecordPayment();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  // Reuse the same Idempotency-Key when the admin retries the same submission; reset on success.
  const idempotencyKeyRef = React.useRef<string | null>(null);

  const form = useForm<RecordPaymentFormInput>({
    resolver: zodResolver(recordPaymentFormSchema),
    defaultValues: {
      amount: '',
      method: 'CASH',
      reference: '',
      receivedAt: todayInputValue(),
    },
  });

  React.useEffect(() => {
    if (!open) return;
    idempotencyKeyRef.current = null;
    setFormError(null);
    form.reset({
      amount: invoice?.balance ?? '',
      method: 'CASH',
      reference: '',
      receivedAt: todayInputValue(),
    });
  }, [open, invoice?.id, invoice?.balance, form]);

  const pending = recordMutation.isPending;
  const selectedMethod = form.watch('method');

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && pending) return;
    if (!nextOpen) {
      setFormError(null);
      idempotencyKeyRef.current = null;
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: RecordPaymentFormInput) {
    if (!invoice) return;
    setFormError(null);
    const payload: RecordPaymentInput = {
      amount: Number(values.amount),
      method: values.method,
      ...(values.reference && values.reference.trim() !== ''
        ? { reference: values.reference.trim() }
        : {}),
      ...(values.receivedAt ? { receivedAt: values.receivedAt } : {}),
    };

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    try {
      const payment = await recordMutation.mutateAsync({
        invoiceId: invoice.id,
        input: payload,
        idempotencyKey: idempotencyKeyRef.current,
      });
      idempotencyKeyRef.current = null;
      toast({
        title: 'Payment recorded',
        description: payment.receiptNo
          ? `Receipt ${payment.receiptNo} recorded for ${invoice.code}.`
          : `Payment recorded for ${invoice.code}.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);
      if (error.code === 'IDEMPOTENCY_KEY_REUSED') {
        idempotencyKeyRef.current = null;
      }
      if (
        (error.action === 'form-field' || error.code === 'VALIDATION_FAILED') &&
        error.details?.length
      ) {
        const allowed: string[] = ['amount', 'method', 'reference', 'receivedAt'];
        let matched = false;
        error.details.forEach((detail) => {
          if (allowed.includes(detail.field)) {
            form.setError(detail.field as FieldPath<RecordPaymentFormInput>, {
              type: 'server',
              message: detail.message,
            });
            matched = true;
          }
        });
        if (matched) return;
      }
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  const errors = form.formState.errors;
  const methodValue = PAYMENT_METHOD_OPTIONS.some((m) => m.value === selectedMethod)
    ? selectedMethod
    : 'CASH';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="pr-8 text-[20px] font-bold leading-tight tracking-[-0.01em]">
            Record Payment
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            {invoice
              ? `Record a manual payment received for invoice ${invoice.code}.`
              : 'Record a manual payment received for this invoice.'}
          </DialogDescription>
        </DialogHeader>

        {invoice && (
          <div className="grid gap-3 rounded-xl border border-border bg-secondary/30 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                Invoice Total
              </p>
              <MoneyText
                amount={invoice.total}
                className="mt-1 block text-sm font-bold leading-none text-foreground"
              />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                Paid So Far
              </p>
              <MoneyText
                amount={invoice.paidAmount}
                className="mt-1 block text-sm font-bold leading-none text-success"
              />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                Balance Due
              </p>
              <MoneyText
                amount={invoice.balance}
                className="mt-1 block text-sm font-bold leading-none text-primary"
              />
            </div>
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && (
            <FormErrorBanner message={formError.message} requestId={formError.requestId} />
          )}

          <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="payment-amount" className={LABEL_CLASS}>
                Amount Received (Rs.) <span className="text-primary">*</span>
              </Label>
              <Input
                id="payment-amount"
                {...form.register('amount')}
                inputMode="decimal"
                placeholder="e.g. 4700"
                className="h-11"
                aria-invalid={Boolean(errors.amount)}
              />
              {fieldError(errors.amount?.message)}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="payment-method" className={LABEL_CLASS}>
                Payment Method <span className="text-primary">*</span>
              </Label>
              <Select
                value={methodValue}
                onValueChange={(value) =>
                  form.setValue('method', value as PaymentMethod, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                disabled={pending}
              >
                <SelectTrigger
                  id="payment-method"
                  className="h-11"
                  aria-invalid={Boolean(errors.method)}
                >
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError(errors.method?.message)}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="payment-reference" className={LABEL_CLASS}>
                Reference (Optional)
              </Label>
              <Input
                id="payment-reference"
                {...form.register('reference')}
                placeholder="Slip / transaction no."
                className="h-11"
                aria-invalid={Boolean(errors.reference)}
              />
              {fieldError(errors.reference?.message)}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="payment-received-at" className={LABEL_CLASS}>
                Received On
              </Label>
              <Input
                id="payment-received-at"
                type="date"
                {...form.register('receivedAt')}
                className="h-11"
                aria-invalid={Boolean(errors.receivedAt)}
              />
              {fieldError(errors.receivedAt?.message)}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={pending}
              className="h-10 px-4 text-sm font-semibold text-foreground/80 !shadow-none"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="success"
              disabled={pending}
              className="h-10 rounded-lg px-5 text-sm font-semibold"
            >
              {pending ? <Loader2 className="animate-spin" /> : <Wallet />}
              {pending ? 'Recording...' : 'Record Payment'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
