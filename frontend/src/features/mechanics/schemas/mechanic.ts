import { z } from 'zod';
import { isValidNepaliPhoneInput } from '@/lib/format/phone';

export interface MechanicRow {
  id: string;
  code: string;
  userId: string;
  name: string;
  phone: string | null;
  email: string;
  specialization: string | null;
  bay: string | null;
  maxConcurrentJobs: number;
  isOnDuty: boolean;
  status: string;
}

export interface MechanicDetail {
  id: string;
  code: string;
  userId: string;
  name: string;
  phone: string | null;
  email: string;
  userStatus: string;
  specialization: string | null;
  bay: string | null;
  maxConcurrentJobs: number;
  isOnDuty: boolean;
}

export interface MechanicListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface MechanicListResponse {
  data: MechanicRow[];
  meta: MechanicListMeta;
}

export interface MechanicListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  status?: 'active' | 'suspended' | 'all';
}

export const mechanicFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(isValidNepaliPhoneInput, 'Enter a valid Nepali phone number'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
});

export type MechanicFormInput = z.infer<typeof mechanicFormSchema>;
