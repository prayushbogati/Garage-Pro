import { z } from 'zod';

export type InventoryItemType = 'PRODUCT' | 'SERVICE';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface InventoryItem {
  id: string;
  type: InventoryItemType;
  name: string;
  description: string;
  price: string;
  priceOnRequest: boolean;
  stockStatus: StockStatus | null;
  stockQty: number | null;
  lowStockQty: number | null;
  estimatedMinutes: number | null;
  photoUrl: string | null;
  vendorId: string | null;
  isActive: boolean;
}

export interface InventoryListResponse {
  data: InventoryItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface VendorOption {
  id: string;
  name: string;
}

export interface VendorOptionResponse {
  data: VendorOption[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export type StockMovementType =
  | 'OPENING_BALANCE'
  | 'PURCHASE_IN'
  | 'USAGE_OUT'
  | 'USAGE_REVERSAL'
  | 'ADJUSTMENT'
  | 'WRITE_OFF';

export interface StockMovement {
  id: string;
  type: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  unitCost: string | null;
  vendorId: string | null;
  reference: string | null;
  reason: string | null;
  createdAt: string;
}

export interface StockMovementListResponse {
  data: StockMovement[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface CreateCatalogItemInput {
  type: InventoryItemType;
  name: string;
  description: string;
  price: number;
  priceOnRequest: boolean;
  lowStockThreshold?: number;
  estimatedMinutes?: number;
  vendorId?: string;
}

export type UpdateCatalogItemInput = Partial<CreateCatalogItemInput> & {
  vendorId?: string;
};

export interface ReceiveStockInput {
  quantity: number;
  vendorId?: string;
  unitCost?: number;
  reference?: string;
}

export interface AdjustStockInput {
  newCountedQuantity: number;
  reason: string;
}

export interface WriteOffStockInput {
  quantity: number;
  reason: string;
}

const decimalString = z
  .string()
  .trim()
  .refine(
    (value) => value !== '' && /^\d+(\.\d{1,2})?$/.test(value),
    'Enter a valid amount (max 2 decimals)'
  );

const optionalIntegerString = (min: number, message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || (/^\d+$/.test(value) && Number(value) >= min), message);

export const catalogItemFormSchema = z.object({
  type: z.enum(['PRODUCT', 'SERVICE'], {
    errorMap: () => ({ message: 'Select an item type' }),
  }),
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(1000, 'Description is too long'),
  price: decimalString,
  priceOnRequest: z.boolean(),
  lowStockThreshold: optionalIntegerString(0, 'Enter a whole number (0 or more)'),
  estimatedMinutes: optionalIntegerString(1, 'Enter a whole number (1 or more)'),
  vendorId: z.string().trim(),
});

export type CatalogItemFormInput = z.infer<typeof catalogItemFormSchema>;

export const receiveStockFormSchema = z.object({
  quantity: optionalIntegerString(1, 'Quantity must be at least 1'),
  vendorId: z.string().trim(),
  unitCost: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value),
      'Enter a valid amount (max 2 decimals)'
    ),
  reference: z.string().trim(),
});

export type ReceiveStockFormInput = z.infer<typeof receiveStockFormSchema>;

export const adjustStockFormSchema = z.object({
  newCountedQuantity: optionalIntegerString(0, 'Counted quantity must be 0 or more'),
  reason: z.string().trim().min(2, 'Reason must be at least 2 characters'),
});

export type AdjustStockFormInput = z.infer<typeof adjustStockFormSchema>;

export const writeOffStockFormSchema = z.object({
  quantity: optionalIntegerString(1, 'Quantity must be at least 1'),
  reason: z.string().trim().min(2, 'Reason must be at least 2 characters'),
});

export type WriteOffStockFormInput = z.infer<typeof writeOffStockFormSchema>;

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  OPENING_BALANCE: 'Opening Balance',
  PURCHASE_IN: 'Purchase In',
  USAGE_OUT: 'Usage Out',
  USAGE_REVERSAL: 'Usage Reversal',
  ADJUSTMENT: 'Adjustment',
  WRITE_OFF: 'Write-off',
};

export const MOVEMENT_TYPES: StockMovementType[] = [
  'OPENING_BALANCE',
  'PURCHASE_IN',
  'USAGE_OUT',
  'USAGE_REVERSAL',
  'ADJUSTMENT',
  'WRITE_OFF',
];
