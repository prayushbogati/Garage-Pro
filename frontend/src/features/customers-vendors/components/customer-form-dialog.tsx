'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus } from 'lucide-react';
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
import { PhoneInput } from '@/components/shared/phone-input';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import { toApiNepaliPhone, toLocalPhoneInput } from '@/lib/format/phone';
import { useCreateCustomer, useUpdateCustomer } from '../api/hooks';
import { customerFormSchema, type CustomerFormInput, type CustomerRow } from '../schemas/customer';

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerRow | null;
}

const CUSTOMER_FIELDS: readonly string[] = ['name', 'address', 'phone'];

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

export function CustomerFormDialog({ open, onOpenChange, customer }: CustomerFormDialogProps) {
  const { toast } = useToast();
  const isEdit = Boolean(customer);
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const form = useForm<CustomerFormInput>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: '', address: '', phone: '' },
  });

  const createMutation = useCreateCustomer();
  const updateMutation = useUpdateCustomer(customer?.id ?? '');
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    form.reset({
      name: customer?.name ?? '',
      address: customer?.address ?? '',
      phone: toLocalPhoneInput(customer?.phone),
    });
  }, [open, customer, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) setFormError(null);
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: CustomerFormInput) {
    setFormError(null);
    const payload = {
      name: values.name.trim(),
      address: values.address.trim(),
      phone: toApiNepaliPhone(values.phone),
    };
    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync(payload)
        : await createMutation.mutateAsync(payload);
      toast({
        title: isEdit ? 'Customer updated' : 'Customer added',
        description: `${saved.name} has been saved.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);

      if (error.action === 'form-field' && error.details?.length) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (CUSTOMER_FIELDS.includes(detail.field)) {
            form.setError(detail.field as keyof CustomerFormInput, {
              type: 'server',
              message: detail.message,
            });
          } else {
            unmatched.push(detail.message);
          }
        });
        if (unmatched.length > 0) {
          setFormError({ message: unmatched.join(' '), requestId: error.requestId });
        }
        return;
      }

      const message = getErrorMessage(error.code, error.message);
      if (error.code === 'PHONE_ALREADY_EXISTS') {
        form.setError('phone', { type: 'server', message });
        return;
      }

      setFormError({ message, requestId: error.requestId });
    }
  }

  const phoneValue = form.watch('phone');

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!max-w-[520px] !gap-0 overflow-hidden !p-0">
        <DialogHeader className="space-y-1.5 border-b border-border px-6 pb-5 pt-6 text-left">
          <DialogTitle className="pr-8 text-[20px] font-bold leading-tight tracking-[-0.01em]">
            {isEdit ? 'Edit Customer' : 'Add Customer'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            Register a new customer profile for garage service &amp; ledger billing
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-4 px-6 py-5">
            {formError && (
              <FormErrorBanner message={formError.message} requestId={formError.requestId} />
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="customer-name" className={LABEL_CLASS}>
                Customer&apos;s Name <span className="text-primary">*</span>
              </Label>
              <Input
                id="customer-name"
                {...form.register('name')}
                placeholder="e.g. Ramesh Adhikari"
                className="h-11"
                aria-invalid={Boolean(form.formState.errors.name)}
              />
              {form.formState.errors.name?.message && (
                <p className="text-xs leading-4 text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="customer-address" className={LABEL_CLASS}>
                Address <span className="text-primary">*</span>
              </Label>
              <Input
                id="customer-address"
                {...form.register('address')}
                placeholder="e.g. Ring Road, Koteshwor-32, Kathmandu"
                className="h-11"
                aria-invalid={Boolean(form.formState.errors.address)}
              />
              {form.formState.errors.address?.message && (
                <p className="text-xs leading-4 text-destructive">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <PhoneInput
              label="Phone Number"
              required
              value={phoneValue}
              onChange={(value) =>
                form.setValue('phone', value, { shouldValidate: true, shouldDirty: true })
              }
              error={form.formState.errors.phone?.message}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-secondary/30 px-6 py-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              className="h-10 px-4 text-sm font-semibold text-foreground/80 !shadow-none"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="info"
              disabled={isPending}
              className="h-10 rounded-lg px-5 text-sm font-semibold"
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Plus />}
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Customer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
