import { z } from 'zod';

export const catalogListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().optional(),
  sort: z.enum(['name', 'price', 'createdAt']).optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
  type: z.enum(['PRODUCT', 'SERVICE']).optional(),
});

export type CatalogListParams = z.infer<typeof catalogListSchema>;

export interface CatalogItem {
  id: string;
  type: 'PRODUCT' | 'SERVICE';
  name: string;
  description: string;
  price: string;
  priceOnRequest: boolean;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | null;
  stockQty: number | null;
  lowStockQty: number | null;
  estimatedMinutes: number | null;
  photoUrl: string | null;
  vendorId: string | null;
  isActive: boolean;
}

export interface CatalogListResponse {
  data: CatalogItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export type CatalogType = 'PRODUCT' | 'SERVICE';
