'use client';

import * as React from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Barcode, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { ImageUpload } from '@/components/shared/image-upload';
import {
  useCreateVehicle,
  useUpdateVehicle,
  useVehicleCustomerOptions,
  useVehiclePhoto,
} from '@/features/vehicles/api/hooks';
import {
  VEHICLE_TYPE_OPTIONS,
  adminVehicleFormSchema,
  createVehicleSchema,
  type CreateVehicleInput,
  type Vehicle,
  type VehicleType,
} from '@/features/vehicles/schemas/vehicle';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';
import { useToast } from '@/hooks/use-toast';

interface VehicleFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle?: Vehicle;
  onSuccess: () => void;
  /** Admin mode: create requires an owner customer picker; edit leaves the owner unchanged. */
  adminMode?: boolean;
}

type VehicleFormValues = CreateVehicleInput & { customerId?: string };

type VehicleField = 'name' | 'type' | 'plateNumber' | 'brand' | 'model' | 'customerId';

const VEHICLE_FIELDS: readonly string[] = ['name', 'type', 'plateNumber', 'brand', 'model'];
const ADMIN_VEHICLE_FIELDS: readonly string[] = [...VEHICLE_FIELDS, 'customerId'];

function fieldError(message?: string) {
  return message ? <p className="text-xs leading-4 text-destructive">{message}</p> : null;
}

export function VehicleForm({
  open,
  onOpenChange,
  vehicle,
  onSuccess,
  adminMode = false,
}: VehicleFormProps) {
  const { toast } = useToast();
  const isEdit = Boolean(vehicle);
  const requireCustomer = adminMode && !isEdit;
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );

  const resolver = React.useMemo(
    () =>
      (requireCustomer
        ? zodResolver(adminVehicleFormSchema)
        : zodResolver(createVehicleSchema)) as Resolver<VehicleFormValues>,
    [requireCustomer]
  );

  const form = useForm<VehicleFormValues>({
    resolver,
    defaultValues: {
      name: '',
      type: undefined,
      plateNumber: '',
      brand: '',
      model: '',
      customerId: '',
    },
  });

  const createMutation = useCreateVehicle();
  const updateMutation = useUpdateVehicle(vehicle?.id ?? '');
  const photoMutation = useVehiclePhoto();
  const customerOptionsQuery = useVehicleCustomerOptions(requireCustomer && open);
  const isPending = createMutation.isPending || updateMutation.isPending || photoMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setPhotoFile(null);
    setFormError(null);
    form.reset({
      name: vehicle?.name ?? '',
      type: (vehicle?.type as VehicleType | undefined) ?? undefined,
      plateNumber: vehicle?.plateNumber ?? '',
      brand: vehicle?.brand ?? '',
      model: vehicle?.model ?? '',
      customerId: '',
    });
  }, [open, vehicle, form]);

  const selectedType = form.watch('type');
  const selectedCustomerId = form.watch('customerId');
  const customerOptions = customerOptionsQuery.data?.data ?? [];
  const activeFields = adminMode ? ADMIN_VEHICLE_FIELDS : VEHICLE_FIELDS;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) {
      setFormError(null);
      setPhotoFile(null);
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: VehicleFormValues) {
    setFormError(null);
    try {
      const { customerId, ...vehicleFields } = values;
      let saved: Vehicle;
      if (isEdit) {
        saved = await updateMutation.mutateAsync({ input: vehicleFields });
      } else {
        const payload: VehicleFormValues = requireCustomer
          ? { ...vehicleFields, customerId: customerId }
          : vehicleFields;
        saved = await createMutation.mutateAsync(payload);
      }

      let photoFailure: string | null = null;
      if (photoFile) {
        try {
          await photoMutation.mutateAsync({ id: saved.id, file: photoFile });
        } catch (err) {
          const error = normaliseError(err);
          photoFailure = getErrorMessage(error.code, error.message);
        }
      }

      if (photoFailure) {
        toast({
          title: 'Vehicle saved without photo',
          description: photoFailure,
          variant: 'destructive',
        });
      } else {
        toast({
          title: isEdit ? 'Vehicle updated' : 'Vehicle added',
          description: `${saved.name} has been saved.`,
        });
      }

      setPhotoFile(null);
      form.reset();
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);

      if (error.action === 'form-field' && error.details?.length) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (activeFields.includes(detail.field)) {
            form.setError(detail.field as VehicleField, {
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
      if (error.code === 'PLATE_ALREADY_EXISTS') {
        form.setError('plateNumber', { type: 'server', message });
        return;
      }

      setFormError({ message, requestId: error.requestId });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!max-w-[690px] !gap-0 overflow-hidden !p-0">
        <DialogHeader className="space-y-1 px-6 pb-5 pt-6 text-left sm:px-7 sm:pt-7">
          <DialogTitle className="pr-8 text-[22px] font-bold leading-tight tracking-[-0.01em]">
            {isEdit ? 'Edit Vehicle' : 'Add New Vehicle'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            {isEdit
              ? "Update this vehicle's details in the garage workshop ledger"
              : 'Register a customer vehicle into the garage workshop ledger'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-5 px-6 pb-6 sm:px-7">
            {formError && (
              <FormErrorBanner message={formError.message} requestId={formError.requestId} />
            )}

            {requireCustomer && (
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-customer"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Vehicle Owner <span className="text-primary">*</span>
                </Label>
                <Select
                  value={selectedCustomerId ?? ''}
                  onValueChange={(value) =>
                    form.setValue('customerId', value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  disabled={customerOptionsQuery.isPending}
                >
                  <SelectTrigger
                    id="vehicle-customer"
                    className="h-11"
                    aria-invalid={Boolean(form.formState.errors.customerId)}
                  >
                    <SelectValue
                      placeholder={
                        customerOptionsQuery.isPending ? 'Loading customers…' : 'Select Customer'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {customerOptions.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name} · {customer.code} · {customer.phone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError(form.formState.errors.customerId?.message)}
                {customerOptionsQuery.isError && (
                  <p className="text-xs leading-4 text-destructive">
                    {getErrorMessage(
                      normaliseError(customerOptionsQuery.error).code,
                      normaliseError(customerOptionsQuery.error).message
                    )}
                  </p>
                )}
                {!customerOptionsQuery.isPending &&
                  !customerOptionsQuery.isError &&
                  customerOptions.length === 0 && (
                    <p className="text-xs leading-4 text-muted-foreground">
                      No active customers found. Add a customer first from Customers &amp; Vendors.
                    </p>
                  )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-name"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Vehicle Name <span className="text-primary">*</span>
                </Label>
                <Input
                  id="vehicle-name"
                  {...form.register('name')}
                  placeholder="e.g. Silver Swift, Pulsar 220"
                  className="h-11"
                  aria-invalid={Boolean(form.formState.errors.name)}
                />
                {fieldError(form.formState.errors.name?.message)}
                <p className="text-xs leading-4 text-muted-foreground">
                  Short recognizable title for customer cards
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-type"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Type <span className="text-primary">*</span>
                </Label>
                <Select
                  value={selectedType ?? ''}
                  onValueChange={(value) =>
                    form.setValue('type', value as VehicleType, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger
                    id="vehicle-type"
                    className="h-11"
                    aria-invalid={Boolean(form.formState.errors.type)}
                  >
                    <SelectValue placeholder="Select Vehicle Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {VEHICLE_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError(form.formState.errors.type?.message)}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-plate"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Plate Number <span className="text-primary">*</span>
                </Label>
                <div className="relative">
                  <Barcode
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70"
                  />
                  <Input
                    id="vehicle-plate"
                    {...form.register('plateNumber')}
                    placeholder="E.G. BA 13 CHA 1234"
                    className="h-11 pl-9"
                    aria-invalid={Boolean(form.formState.errors.plateNumber)}
                  />
                </div>
                {fieldError(form.formState.errors.plateNumber?.message)}
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-brand"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Brand <span className="text-primary">*</span>
                </Label>
                <Input
                  id="vehicle-brand"
                  {...form.register('brand')}
                  placeholder="e.g. Honda"
                  className="h-11"
                  aria-invalid={Boolean(form.formState.errors.brand)}
                />
                {fieldError(form.formState.errors.brand?.message)}
              </div>

              <div className="flex flex-col gap-2">
                <Label
                  htmlFor="vehicle-model"
                  className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
                >
                  Model <span className="text-primary">*</span>
                </Label>
                <Input
                  id="vehicle-model"
                  {...form.register('model')}
                  placeholder="e.g. Creta SX / Swift Dzire"
                  className="h-11"
                  aria-invalid={Boolean(form.formState.errors.model)}
                />
                {fieldError(form.formState.errors.model?.message)}
              </div>
            </div>

            <ImageUpload
              key={`${open ? 'open' : 'closed'}-${vehicle?.id ?? 'new'}`}
              value={photoFile}
              existingUrl={vehicle?.photoUrl ?? null}
              onChange={setPhotoFile}
              label="Vehicle Photo (Optional)"
              helperText="PNG, JPG or WEBP up to 5MB (shows on vehicle card)"
              disabled={isPending}
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-border bg-secondary/40 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
              className="h-10 justify-center px-3 text-sm font-semibold text-foreground/80 !shadow-none hover:bg-background/70 sm:justify-start"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="info"
              disabled={isPending}
              className="h-10 w-full rounded-lg px-5 text-sm font-semibold sm:w-auto"
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Plus />}
              {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Vehicle'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
