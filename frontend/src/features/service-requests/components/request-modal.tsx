'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Car, Loader2, Plus, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { useCreateServiceRequest } from '@/features/service-requests/api/hooks';
import {
  createServiceRequestSchema,
  type CreateServiceRequestInput,
  type ServiceRequest,
} from '@/features/service-requests/schemas/service-request';
import type { Vehicle } from '@/features/vehicles/schemas/vehicle';
import type { CatalogItem } from '@/features/catalog/schemas/catalog';
import { normaliseError, getErrorMessage } from '@/lib/api/errors';
import { useToast } from '@/hooks/use-toast';

interface RequestModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicles: Vehicle[];
  vehiclesLoading?: boolean;
  services?: CatalogItem[];
  initialItem?: CatalogItem | null;
  onSuccess?: (request: ServiceRequest) => void;
}

type RequestField = 'vehicleId' | 'catalogItemId' | 'category' | 'description';

const REQUEST_FIELDS: readonly string[] = ['vehicleId', 'catalogItemId', 'category', 'description'];

const FIELD_LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

function fieldError(message?: string) {
  return message ? <p className="text-xs leading-4 text-destructive">{message}</p> : null;
}

export function RequestModal({
  open,
  onOpenChange,
  vehicles,
  vehiclesLoading = false,
  services = [],
  initialItem = null,
  onSuccess,
}: RequestModalProps) {
  const { toast } = useToast();
  const createMutation = useCreateServiceRequest();
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  const prevOpenRef = React.useRef(false);
  const prevInitialIdRef = React.useRef<string | null>(null);

  const form = useForm<CreateServiceRequestInput>({
    resolver: zodResolver(createServiceRequestSchema),
    defaultValues: {
      vehicleId: '',
      catalogItemId: undefined,
      category: undefined,
      description: '',
    },
  });

  const isPending = createMutation.isPending;

  React.useEffect(() => {
    const initialId = initialItem?.id ?? null;
    if (!open) {
      prevOpenRef.current = false;
      return;
    }
    const isNewOpen = !prevOpenRef.current || prevInitialIdRef.current !== initialId;
    if (!isNewOpen) return;

    prevOpenRef.current = true;
    prevInitialIdRef.current = initialId;
    setFormError(null);
    form.reset({
      vehicleId: '',
      catalogItemId: initialId ?? undefined,
      category: undefined,
      description: '',
    });
  }, [open, initialItem?.id, form]);

  React.useEffect(() => {
    if (!open) return;
    if (!form.getValues('vehicleId') && vehicles.length === 1) {
      form.setValue('vehicleId', vehicles[0].id, { shouldValidate: false });
    }
  }, [open, vehicles, form]);

  const categoryOptions = React.useMemo(() => {
    const options = services.map((service) => ({ id: service.id, label: service.name }));
    if (initialItem && !options.some((option) => option.id === initialItem.id)) {
      options.unshift({ id: initialItem.id, label: initialItem.name });
    }
    return options;
  }, [services, initialItem]);

  const selectedVehicleId = form.watch('vehicleId');
  const selectedCatalogItemId = form.watch('catalogItemId');
  const selectedCategory = form.watch('category');

  const categorySelectValue = selectedCatalogItemId
    ? `catalog:${selectedCatalogItemId}`
    : selectedCategory !== undefined
      ? 'other'
      : '';

  const noVehicles = !vehiclesLoading && vehicles.length === 0;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) setFormError(null);
    onOpenChange(nextOpen);
  }

  function handleCategoryChange(value: string) {
    form.clearErrors(['catalogItemId', 'category']);
    if (value === 'other') {
      form.setValue('catalogItemId', undefined, { shouldDirty: true });
      form.setValue('category', '', { shouldDirty: true });
      return;
    }
    if (value.startsWith('catalog:')) {
      const id = value.slice('catalog:'.length);
      form.setValue('catalogItemId', id, { shouldDirty: true, shouldValidate: false });
      form.setValue('category', undefined, { shouldDirty: true });
    }
  }

  async function onSubmit(values: CreateServiceRequestInput) {
    setFormError(null);
    const payload: CreateServiceRequestInput = {
      vehicleId: values.vehicleId,
      ...(values.catalogItemId ? { catalogItemId: values.catalogItemId } : {}),
      ...(values.category?.trim() ? { category: values.category.trim() } : {}),
      ...(values.description?.trim() ? { description: values.description.trim() } : {}),
    };

    try {
      const created = await createMutation.mutateAsync(payload);
      toast({
        title: 'Request submitted',
        description: `Service request ${created.code} has been created.`,
      });
      form.reset();
      setFormError(null);
      onSuccess?.(created);
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);

      if (error.action === 'form-field' && error.details?.length) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (REQUEST_FIELDS.includes(detail.field)) {
            form.setError(detail.field as RequestField, {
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

      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!max-w-[630px] !gap-0 overflow-hidden !p-0">
        <DialogHeader className="space-y-1 px-6 pb-5 pt-6 text-left sm:px-7 sm:pt-7">
          <DialogTitle className="pr-8 text-[22px] font-bold leading-tight tracking-[-0.01em]">
            Request Service
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-muted-foreground">
            Submit a new service or maintenance request for your vehicle
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="space-y-5 px-6 pb-6 sm:px-7">
            {formError && (
              <FormErrorBanner message={formError.message} requestId={formError.requestId} />
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="request-vehicle" className={FIELD_LABEL_CLASS}>
                Select Vehicle <span className="text-primary">*</span>
              </Label>

              {noVehicles ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4">
                  <p className="text-sm font-semibold text-foreground">
                    No vehicles registered yet
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Add a vehicle before submitting a service request.
                  </p>
                  <Button asChild variant="info" size="sm" className="mt-3 rounded-lg shadow-none">
                    <Link href="/customer/vehicles" onClick={() => onOpenChange(false)}>
                      <Plus />
                      Add Vehicle
                    </Link>
                  </Button>
                </div>
              ) : (
                <Select
                  value={selectedVehicleId}
                  onValueChange={(value) =>
                    form.setValue('vehicleId', value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  disabled={vehiclesLoading || isPending}
                >
                  <SelectTrigger
                    id="request-vehicle"
                    className="h-11 rounded-lg px-4"
                    aria-invalid={Boolean(form.formState.errors.vehicleId)}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Car
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                      />
                      <SelectValue
                        placeholder={
                          vehiclesLoading ? 'Loading vehicles...' : 'Select your vehicle'
                        }
                      />
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {vehicles.map((vehicle) => (
                      <SelectItem key={vehicle.id} value={vehicle.id}>
                        {vehicle.name} ({vehicle.plateNumber})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {fieldError(form.formState.errors.vehicleId?.message)}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="request-category" className={FIELD_LABEL_CLASS}>
                Service / Issue Category <span className="text-primary">*</span>
              </Label>

              <Select
                value={categorySelectValue}
                onValueChange={handleCategoryChange}
                disabled={isPending}
              >
                <SelectTrigger
                  id="request-category"
                  className="h-11 rounded-lg px-4"
                  aria-invalid={Boolean(form.formState.errors.catalogItemId)}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Wrench
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                    <SelectValue placeholder="Select service or component issue" />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((option) => (
                    <SelectItem key={option.id} value={`catalog:${option.id}`}>
                      {option.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="other">Other (describe below)</SelectItem>
                </SelectContent>
              </Select>
              {fieldError(form.formState.errors.catalogItemId?.message)}

              {selectedCategory !== undefined && (
                <div className="mt-1 flex flex-col gap-2">
                  <Label htmlFor="request-category-other" className={FIELD_LABEL_CLASS}>
                    Specify Category <span className="text-primary">*</span>
                  </Label>
                  <Input
                    id="request-category-other"
                    {...form.register('category')}
                    placeholder="e.g. Engine noise / Custom service"
                    className="h-11"
                    disabled={isPending}
                    aria-invalid={Boolean(form.formState.errors.category)}
                  />
                  {fieldError(form.formState.errors.category?.message)}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="request-description" className={FIELD_LABEL_CLASS}>
                Describe Issue (Optional / Details)
              </Label>
              <Textarea
                id="request-description"
                {...form.register('description')}
                placeholder="Describe issue in here..."
                className="min-h-[104px] resize-none rounded-lg"
                disabled={isPending}
                aria-invalid={Boolean(form.formState.errors.description)}
              />
              {fieldError(form.formState.errors.description?.message)}
            </div>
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
              disabled={isPending || noVehicles}
              className="h-11 w-full rounded-lg px-6 text-sm font-semibold sm:w-auto"
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Plus />}
              {isPending ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
