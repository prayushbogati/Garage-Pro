import { z } from 'zod';
import { isValidNepaliPhoneInput } from '@/lib/format/phone';

export interface VehicleSummary {
  id: string;
  code: string;
  name: string;
  plateNumber: string;
}

export interface CustomerRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string | null;
  kind: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
  joinedAt: string;
  primaryVehicle: VehicleSummary | null;
}

export interface CustomerDetail {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string | null;
  kind: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
  joinedAt: string;
  vehicles: VehicleSummary[];
}

export interface ListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface CustomerListResponse {
  data: CustomerRow[];
  meta: ListMeta;
}

export interface CustomerListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  status?: 'active' | 'inactive' | 'all';
}

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  address: z.string().trim().min(1, 'Address is required'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(isValidNepaliPhoneInput, 'Enter a valid Nepali phone number'),
});

export type CustomerFormInput = z.infer<typeof customerFormSchema>;

export const KIND_LABELS: Record<string, string> = {
  INDIVIDUAL: 'Individual Client',
  FLEET_PARTNER: 'Fleet Partner',
};

export function customerKindLabel(kind: string | null | undefined): string {
  if (!kind) return 'Individual Client';
  return KIND_LABELS[kind] ?? kind;
}
