import { z } from 'zod';

export const serviceHistoryListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sort: z.enum(['code', 'title', 'status', 'requestedAt', 'completedAt']).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  status: z.enum(['PENDING', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
});

export type ServiceHistoryListParams = z.infer<typeof serviceHistoryListSchema>;

export interface ServiceHistoryItem {
  id: string;
  code: string;
  status: string;
  displayStatus: string;
  title: string;
  issueDescription: string | null;
  requestedAt: string;
  approvedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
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
  invoice: {
    id: string;
    code: string;
    status: string;
  } | null;
}

export interface ServiceHistoryListResponse {
  data: ServiceHistoryItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface HistoryVehicleLookup {
  id: string;
  type: string;
}

export interface HistoryVehicleListResponse {
  data: HistoryVehicleLookup[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface HistoryBillingSummary {
  settled: string;
  pendingBalance: string;
  annualBilled: string;
  fiscalYear: string;
}
