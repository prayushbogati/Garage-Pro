import { z } from 'zod';
import { isValidNepaliPhoneInput } from '@/lib/format/phone';
import type { ListMeta } from './customer';

export interface VendorRow {
  id: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
}

export interface VendorListResponse {
  data: VendorRow[];
  meta: ListMeta;
}

export interface VendorListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  status?: 'active' | 'inactive' | 'all';
}

export const vendorFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  address: z.string().trim().min(1, 'Address is required'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(isValidNepaliPhoneInput, 'Enter a valid Nepali phone number'),
});

export type VendorFormInput = z.infer<typeof vendorFormSchema>;
