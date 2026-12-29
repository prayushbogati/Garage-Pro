'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Send } from 'lucide-react';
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
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { MoneyText } from '@/components/shared/money-text';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { useIssueInvoice } from '../api/hooks';
import type { PaymentInvoice } from '../schemas/payment';

interface IssuePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: PaymentInvoice | null;
}

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

const issueFormSchema = z.object({
  dueDate: z.string().optional(),
});

type IssueFormInput = z.infer<typeof issueFormSchema>;

export function IssuePaymentDialog({ open, onOpenChange, invoice }: IssuePaymentDialogProps) {
  const { toast } = useToast();
  const issueMutation = useIssueInvoice();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const form = useForm<IssueFormInput>({
    resolver: zodResolver(issueFormSchema),
    defaultValues: { dueDate: '' },
  });

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    form.reset({ dueDate: '' });
  }, [open, invoice?.id, form]);

  const pending = issueMutation.isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && pending) return;
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: IssueFormInput) {
    if (!invoice) return;
    setFormError(null);
    try {
      await issueMutation.mutateAsync({
        id: invoice.id,
        input: values.dueDate ? { dueDate: values.dueDate } : {},
      });
      toast({
        title: 'Payment requested',
        description: `Invoice ${invoice.code} has been issued to ${invoice.customer.name}.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="pr-8 text-[20px] font-bold leading-tight tracking-[-0.01em]">
            Request Payment
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            {invoice
              ? `Issue invoice ${invoice.code} and notify ${invoice.customer.name} that payment is due.`
              : 'Issue this invoice and notify the customer that payment is due.'}
          </DialogDescription>
        </DialogHeader>

        {invoice && (
          <div className="grid gap-3 rounded-xl border border-border bg-secondary/30 p-4 sm:grid-cols-2">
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
                Customer
              </p>
              <p className="mt-1 truncate text-sm font-semibold leading-none text-foreground">
                {invoice.customer.name}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && (
            <FormErrorBanner message={formError.message} requestId={formError.requestId} />
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="issue-due-date" className={LABEL_CLASS}>
              Due Date (Optional)
            </Label>
            <Input id="issue-due-date" type="date" {...form.register('dueDate')} className="h-11" />
            <p className="text-xs leading-4 text-muted-foreground">
              Leave empty to use the garage default due period.
            </p>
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
              variant="default"
              disabled={pending}
              className="h-10 rounded-lg px-5 text-sm font-semibold"
            >
              {pending ? <Loader2 className="animate-spin" /> : <Send />}
              {pending ? 'Sending...' : 'Req. Payment'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
