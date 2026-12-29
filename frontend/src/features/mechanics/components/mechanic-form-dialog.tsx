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
import { useCreateMechanic, useUpdateMechanic } from '../api/hooks';
import { mechanicFormSchema, type MechanicFormInput, type MechanicRow } from '../schemas/mechanic';

interface MechanicFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mechanic?: MechanicRow | null;
}

const MECHANIC_FIELDS: readonly string[] = ['name', 'phone', 'email'];

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

export function MechanicFormDialog({ open, onOpenChange, mechanic }: MechanicFormDialogProps) {
  const { toast } = useToast();
  const isEdit = Boolean(mechanic);
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const form = useForm<MechanicFormInput>({
    resolver: zodResolver(mechanicFormSchema),
    defaultValues: { name: '', phone: '', email: '' },
  });

  const createMutation = useCreateMechanic();
  const updateMutation = useUpdateMechanic(mechanic?.id ?? '');
  const isPending = createMutation.isPending || updateMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    form.reset({
      name: mechanic?.name ?? '',
      phone: toLocalPhoneInput(mechanic?.phone),
      email: mechanic?.email ?? '',
    });
  }, [open, mechanic, form]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) setFormError(null);
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: MechanicFormInput) {
    setFormError(null);
    const payload = {
      name: values.name.trim(),
      phone: toApiNepaliPhone(values.phone),
      email: values.email.trim().toLowerCase(),
    };
    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync(payload)
        : await createMutation.mutateAsync(payload);
      toast({
        title: isEdit ? 'Mechanic updated' : 'Mechanic added',
        description: isEdit
          ? `${saved.name} has been saved.`
          : `${saved.name} has been added. A set-password invite was sent to ${saved.email}.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);

      if (error.action === 'form-field' && error.details?.length) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (MECHANIC_FIELDS.includes(detail.field)) {
            form.setError(detail.field as keyof MechanicFormInput, {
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
      if (error.code === 'EMAIL_ALREADY_EXISTS') {
        form.setError('email', { type: 'server', message });
        return;
      }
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
      <DialogContent className="!max-w-[600px] !gap-0 overflow-hidden !p-0">
        <DialogHeader className="space-y-1.5 border-b border-border px-6 pb-5 pt-6 text-left">
          <DialogTitle className="pr-8 text-[20px] font-bold leading-tight tracking-[-0.01em]">
            {isEdit ? 'Edit Mechanic' : 'Add Mechanic'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            Register a new automotive technician or workshop mechanic profile
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-4 px-6 py-5">
            {formError && (
              <FormErrorBanner message={formError.message} requestId={formError.requestId} />
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="mechanic-name" className={LABEL_CLASS}>
                Mechanic&apos;s Name <span className="text-primary">*</span>
              </Label>
              <Input
                id="mechanic-name"
                {...form.register('name')}
                placeholder="e.g. Deepak Thapa / Suman Gurung"
                className="h-11"
                aria-invalid={Boolean(form.formState.errors.name)}
              />
              {form.formState.errors.name?.message && (
                <p className="text-xs leading-4 text-destructive">
                  {form.formState.errors.name.message}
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

            <div className="flex flex-col gap-2">
              <Label htmlFor="mechanic-email" className={LABEL_CLASS}>
                Email Address <span className="text-primary">*</span>
              </Label>
              <Input
                id="mechanic-email"
                type="email"
                {...form.register('email')}
                placeholder="deepak.thapa@autotrack.np"
                className="h-11"
                aria-invalid={Boolean(form.formState.errors.email)}
              />
              {form.formState.errors.email?.message && (
                <p className="text-xs leading-4 text-destructive">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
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
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Mechanic'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
