'use client';

import * as React from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormErrorBanner } from '@/components/shared/form-error-banner';
import { ImageUpload } from '@/components/shared/image-upload';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage, normaliseError } from '@/lib/api/errors';
import {
  useActiveVendorOptions,
  useCatalogPhoto,
  useCreateCatalogItem,
  useDeleteCatalogItem,
  useUpdateCatalogItem,
} from '../api/hooks';
import {
  catalogItemFormSchema,
  type CatalogItemFormInput,
  type CreateCatalogItemInput,
  type InventoryItem,
  type InventoryItemType,
  type UpdateCatalogItemInput,
} from '../schemas/inventory';

interface CatalogItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: InventoryItem | null;
}

const LABEL_CLASS = 'text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground';
const NO_VENDOR = 'none';

const FORM_FIELDS: readonly string[] = [
  'type',
  'name',
  'description',
  'price',
  'priceOnRequest',
  'lowStockThreshold',
  'estimatedMinutes',
  'vendorId',
];

function fieldError(message?: string) {
  return message ? <p className="text-xs leading-4 text-destructive">{message}</p> : null;
}

export function CatalogItemDialog({ open, onOpenChange, item }: CatalogItemDialogProps) {
  const { toast } = useToast();
  const isEdit = Boolean(item);
  const [formError, setFormError] = React.useState<{ message: string; requestId?: string } | null>(
    null
  );
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [removeOpen, setRemoveOpen] = React.useState(false);

  const form = useForm<CatalogItemFormInput>({
    resolver: zodResolver(catalogItemFormSchema),
    defaultValues: {
      type: 'PRODUCT',
      name: '',
      description: '',
      price: '',
      priceOnRequest: false,
      lowStockThreshold: '',
      estimatedMinutes: '',
      vendorId: '',
    },
  });

  const createMutation = useCreateCatalogItem();
  const updateMutation = useUpdateCatalogItem();
  const photoMutation = useCatalogPhoto();
  const deleteMutation = useDeleteCatalogItem();
  const vendorsQuery = useActiveVendorOptions(open);
  const vendors = vendorsQuery.data?.data ?? [];
  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    photoMutation.isPending ||
    deleteMutation.isPending;

  React.useEffect(() => {
    if (!open) return;
    setFormError(null);
    setPhotoFile(null);
    setRemoveOpen(false);
    form.reset({
      type: item?.type ?? 'PRODUCT',
      name: item?.name ?? '',
      description: item?.description ?? '',
      price: item?.price ?? '',
      priceOnRequest: item?.priceOnRequest ?? false,
      lowStockThreshold:
        item?.type === 'PRODUCT' && item.lowStockQty !== null && item.lowStockQty !== undefined
          ? String(item.lowStockQty)
          : '',
      estimatedMinutes:
        item?.type === 'SERVICE' &&
        item.estimatedMinutes !== null &&
        item.estimatedMinutes !== undefined
          ? String(item.estimatedMinutes)
          : '',
      vendorId: item?.vendorId ?? '',
    });
  }, [open, item, form]);

  const selectedType = form.watch('type');
  const selectedVendor = form.watch('vendorId');
  const priceOnRequest = form.watch('priceOnRequest');
  const isProduct = selectedType === 'PRODUCT';

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isPending) return;
    if (!nextOpen) {
      setFormError(null);
      setPhotoFile(null);
      setRemoveOpen(false);
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: CatalogItemFormInput) {
    setFormError(null);
    const type = values.type;
    const base = {
      type,
      name: values.name.trim(),
      description: values.description.trim(),
      price: Number(values.price),
      priceOnRequest: values.priceOnRequest,
    };

    try {
      let saved: InventoryItem;
      if (isEdit && item) {
        const updatePayload: UpdateCatalogItemInput = {
          ...base,
          vendorId: values.vendorId,
          ...(type === 'PRODUCT'
            ? {
                lowStockThreshold:
                  values.lowStockThreshold.trim() === '' ? 5 : Number(values.lowStockThreshold),
              }
            : {}),
          ...(type === 'SERVICE' && values.estimatedMinutes.trim() !== ''
            ? { estimatedMinutes: Number(values.estimatedMinutes) }
            : {}),
        };
        saved = await updateMutation.mutateAsync({ id: item.id, input: updatePayload });
      } else {
        const createPayload: CreateCatalogItemInput = {
          ...base,
          ...(values.vendorId ? { vendorId: values.vendorId } : {}),
          ...(type === 'PRODUCT' && values.lowStockThreshold.trim() !== ''
            ? { lowStockThreshold: Number(values.lowStockThreshold) }
            : {}),
          ...(type === 'SERVICE' && values.estimatedMinutes.trim() !== ''
            ? { estimatedMinutes: Number(values.estimatedMinutes) }
            : {}),
        };
        saved = await createMutation.mutateAsync(createPayload);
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
          title: 'Item saved without photo',
          description: photoFailure,
          variant: 'destructive',
        });
      } else {
        toast({
          title: isEdit ? 'Item updated' : 'Item added',
          description: `${saved.name} has been saved.`,
        });
      }

      setPhotoFile(null);
      form.reset();
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);
      if (
        (error.action === 'form-field' || error.code === 'VALIDATION_FAILED') &&
        error.details?.length
      ) {
        const unmatched: string[] = [];
        error.details.forEach((detail) => {
          if (FORM_FIELDS.includes(detail.field)) {
            form.setError(detail.field as FieldPath<CatalogItemFormInput>, {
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

  async function handleRemove() {
    if (!item) return;
    setFormError(null);
    try {
      await deleteMutation.mutateAsync(item.id);
      toast({
        title: 'Item removed',
        description: `${item.name} is no longer available in the catalog.`,
      });
      form.reset();
      setPhotoFile(null);
      onOpenChange(false);
    } catch (err) {
      const error = normaliseError(err);
      setFormError({
        message: getErrorMessage(error.code, error.message),
        requestId: error.requestId,
      });
    }
  }

  const errors = form.formState.errors;
  const vendorValue =
    selectedVendor && vendors.some((v) => v.id === selectedVendor) ? selectedVendor : NO_VENDOR;

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="!max-w-[700px] !gap-0 overflow-hidden !p-0">
          <DialogHeader className="space-y-1.5 border-b border-border px-6 pb-5 pt-6 text-left sm:px-8">
            <DialogTitle className="pr-8 text-[22px] font-bold leading-tight tracking-[-0.01em]">
              {isEdit ? 'Edit Part or Service' : 'Add Part or Service'}
            </DialogTitle>
            <DialogDescription className="text-sm leading-5 text-muted-foreground">
              {isEdit
                ? 'Update this spare part or workshop service package in the garage ledger'
                : 'Add a replacement spare part or workshop service package to the garage ledger'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="max-h-[68vh] space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
              {formError && (
                <FormErrorBanner message={formError.message} requestId={formError.requestId} />
              )}

              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="catalog-name" className={LABEL_CLASS}>
                    Item Name <span className="text-primary">*</span>
                  </Label>
                  <Input
                    id="catalog-name"
                    {...form.register('name')}
                    placeholder="e.g. Brembo Ceramic Brake Pads / Oil Filter"
                    className="h-11"
                    aria-invalid={Boolean(errors.name)}
                  />
                  {fieldError(errors.name?.message)}
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="catalog-type" className={LABEL_CLASS}>
                    Type <span className="text-primary">*</span>
                  </Label>
                  <Select
                    value={selectedType}
                    onValueChange={(value) =>
                      form.setValue('type', value as InventoryItemType, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    disabled={isEdit || isPending}
                  >
                    <SelectTrigger
                      id="catalog-type"
                      className="h-11"
                      aria-invalid={Boolean(errors.type)}
                    >
                      <SelectValue placeholder="Select Item Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PRODUCT">Product (Spare Part)</SelectItem>
                      <SelectItem value="SERVICE">Service (Workshop Package)</SelectItem>
                    </SelectContent>
                  </Select>
                  {fieldError(errors.type?.message)}
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="catalog-price" className={LABEL_CLASS}>
                    Selling Price (Rs.) <span className="text-primary">*</span>
                  </Label>
                  <Input
                    id="catalog-price"
                    {...form.register('price')}
                    inputMode="decimal"
                    placeholder="e.g. 4200"
                    className="h-11"
                    aria-invalid={Boolean(errors.price)}
                  />
                  {fieldError(errors.price?.message)}
                  <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs font-medium text-foreground/80">
                    <Checkbox
                      checked={priceOnRequest}
                      onCheckedChange={(checked) => {
                        const next = checked === true;
                        form.setValue('priceOnRequest', next, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                        if (next && form.getValues('price').trim() === '') {
                          form.setValue('price', '0', { shouldDirty: true, shouldValidate: true });
                        }
                      }}
                      disabled={isPending}
                      aria-label="Price on request"
                    />
                    Price on request
                  </label>
                </div>

                {isProduct ? (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="catalog-low-stock" className={LABEL_CLASS}>
                      Low Stock Threshold
                    </Label>
                    <Input
                      id="catalog-low-stock"
                      {...form.register('lowStockThreshold')}
                      inputMode="numeric"
                      placeholder="5"
                      className="h-11"
                      aria-invalid={Boolean(errors.lowStockThreshold)}
                    />
                    {fieldError(errors.lowStockThreshold?.message)}
                    <p className="text-xs leading-4 text-muted-foreground">
                      {isEdit
                        ? 'Stock status updates automatically as units move in and out.'
                        : 'New products start with 0 stock. Receive or adjust stock after saving.'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="catalog-estimated-minutes" className={LABEL_CLASS}>
                      Estimated Minutes
                    </Label>
                    <Input
                      id="catalog-estimated-minutes"
                      {...form.register('estimatedMinutes')}
                      inputMode="numeric"
                      placeholder="e.g. 45"
                      className="h-11"
                      aria-invalid={Boolean(errors.estimatedMinutes)}
                    />
                    {fieldError(errors.estimatedMinutes?.message)}
                    <p className="text-xs leading-4 text-muted-foreground">
                      Shown as the estimated turnaround on service cards.
                    </p>
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="catalog-description" className={LABEL_CLASS}>
                    Description <span className="text-primary">*</span>
                  </Label>
                  <Textarea
                    id="catalog-description"
                    {...form.register('description')}
                    placeholder="Enter part specifications, vehicle compatibility details, or service scope notes..."
                    className="min-h-[104px]"
                    aria-invalid={Boolean(errors.description)}
                  />
                  {fieldError(errors.description?.message)}
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor="catalog-vendor" className={LABEL_CLASS}>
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
                    disabled={isPending}
                  >
                    <SelectTrigger id="catalog-vendor" className="h-11">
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

                <ImageUpload
                  label="Item Photo (Optional)"
                  value={photoFile}
                  existingUrl={item?.photoUrl ?? null}
                  onChange={setPhotoFile}
                  helperText="PNG, JPG or WEBP up to 5MB (shown on inventory cards)"
                  disabled={isPending}
                  className="sm:col-span-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/30 px-6 py-4 sm:px-8">
              {isEdit ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRemoveOpen(true)}
                  disabled={isPending}
                  className="h-10 px-3 text-sm font-semibold text-destructive !shadow-none hover:bg-danger-soft"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove Item
                </Button>
              ) : (
                <span />
              )}
              <div className="ml-auto flex items-center gap-2">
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
                  {isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Item'}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Remove catalog item?"
        description={
          item
            ? `Remove ${item.name} from the catalog? Existing service requests and invoices keep their saved details.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          void handleRemove();
        }}
      />
    </>
  );
}
