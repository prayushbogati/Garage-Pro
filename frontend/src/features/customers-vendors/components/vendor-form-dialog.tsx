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
import { useCreateVendor, useUpdateVendor } from '../api/hooks';
import { vendorFormSchema, type VendorFormInput, type VendorRow } from '../schemas/vendor';

interface VendorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendor?: VendorRow | null;
}

const VENDOR_FIELDS: readonly string[] = ['name', 'address', 'phone'];

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

export function VendorFormDialog({ open, onOpenChange, vendor }: VendorFormDialogProps) {
  const { toast } = useToast();
  const isEdit = Boolean(vendor);
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const form = useForm<VendorFormInput>({
    resolver: zodResolver(vendorFormSchema),
    defaultValues: { name: '', address: '', phone: '' },
  });

  const createMutation = useCreateVendor();
  const updateMutation = useUpdateVendor(vendor?.id ?? '');
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    form.reset({
      name: vendor?.name ?? '',
      address: vendor?.address ?? '',
      phone: toLocalPhoneInput(vendor?.phone),
    });
  }, [open, vendor, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) setFormError(null);
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: VendorFormInput) {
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
        title: isEdit ? 'Vendor updated' : 'Vendor added',
        description: `${saved.name} has been saved.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);

      if (error.action === 'form-field' && error.details?.length) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (VENDOR_FIELDS.includes(detail.field)) {
            form.setError(detail.field as keyof VendorFormInput, {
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
            {isEdit ? 'Edit Vendor' : 'Add Vendor'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            Register a spare parts supplier or external vendor for procurement
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-4 px-6 py-5">
            {formError && (
              <FormErrorBanner message={formError.message} requestId={formError.requestId} />
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="vendor-name" className={LABEL_CLASS}>
                Vendor Name <span className="text-primary">*</span>
              </Label>
              <Input
                id="vendor-name"
                {...form.register('name')}
                placeholder="e.g. Bosch Auto Spares Nepal / Castrol Dist."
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
              <Label htmlFor="vendor-address" className={LABEL_CLASS}>
                Address <span className="text-primary">*</span>
              </Label>
              <Input
                id="vendor-address"
                {...form.register('address')}
                placeholder="e.g. Teku Industrial Area, Kathmandu"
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
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Vendor'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
