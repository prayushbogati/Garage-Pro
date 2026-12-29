import { z } from 'zod';

export const SERVICE_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;

export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const createServiceRequestSchema = z
  .object({
    vehicleId: z.string().min(1, 'Select a vehicle'),
    catalogItemId: z.string().optional(),
    category: z.string().optional(),
    description: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const catalogItemId = value.catalogItemId?.trim();
    const category = value.category?.trim();

    if (!catalogItemId && category === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['catalogItemId'],
        message: 'Select a service or issue category',
      });
    } else if (category !== undefined && category.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Category must be at least 2 characters',
      });
    }

    const description = value.description?.trim();
    if (description && description.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['description'],
        message: 'Description must be at least 2 characters',
      });
    }
  });

export type CreateServiceRequestInput = z.infer<typeof createServiceRequestSchema>;

export const serviceRequestListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sort: z.enum(['code', 'title', 'status', 'requestedAt', 'completedAt']).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  status: z.enum(SERVICE_REQUEST_STATUSES).optional(),
});

export type ServiceRequestListParams = z.infer<typeof serviceRequestListSchema>;

export interface ServiceRequestItem {
  id: string;
  catalogItemId: string | null;
  description: string;
  quantity: number;
  unitPrice: string;
}

export interface ServiceRequest {
  id: string;
  code: string;
  status: ServiceRequestStatus;
  displayStatus: string;
  title: string;
  issueDescription: string | null;
  requestedAt: string;
  approvedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  mechanicNotes: string | null;
  customer: { id: string; code: string; name: string } | null;
  vehicle: {
    id: string;
    code: string;
    name: string;
    plateNumber: string;
  } | null;
  mechanic: {
    id: string;
    code: string;
    name: string;
  } | null;
  items: ServiceRequestItem[];
  invoice: {
    id: string;
    code: string;
    status: string;
  } | null;
}

export interface ServiceRequestListResponse {
  data: ServiceRequest[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
