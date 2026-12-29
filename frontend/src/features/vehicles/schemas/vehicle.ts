import { z } from 'zod';
import {
  VEHICLE_TYPES,
  VEHICLE_TYPE_OPTIONS,
  vehicleTypeLabel,
  type VehicleType,
} from '@/lib/format/vehicle';

export { VEHICLE_TYPES, VEHICLE_TYPE_OPTIONS, vehicleTypeLabel };
export type { VehicleType };

export const createVehicleSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  type: z.enum(VEHICLE_TYPES, {
    errorMap: () => ({ message: 'Select a vehicle type' }),
  }),
  plateNumber: z.string().trim().min(1, 'Plate number is required'),
  brand: z.string().trim().min(2, 'Brand must be at least 2 characters'),
  model: z.string().trim().min(2, 'Model must be at least 2 characters'),
  modelYear: z.number().int().min(1900).max(2100).optional(),
  odometerKm: z.number().int().min(0).optional(),
  nextServiceDueAt: z.string().optional(),
});

export const updateVehicleSchema = createVehicleSchema.partial();

/** Admin create form adds the required customer owner picker. */
export const adminVehicleFormSchema = createVehicleSchema.extend({
  customerId: z.string().trim().min(1, 'Select a customer'),
});

export type AdminVehicleFormInput = z.infer<typeof adminVehicleFormSchema>;

export interface VehicleStats {
  totalRegistered: number;
  inActiveBays: number;
  dueForService: number;
}

export interface VehicleStatsResponse {
  data: VehicleStats;
}

export interface VehicleCustomerOption {
  id: string;
  code: string;
  name: string;
  phone: string;
}

export interface VehicleCustomerOptionsResponse {
  data: VehicleCustomerOption[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export const vehicleListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sort: z.enum(['name', 'plateNumber', 'brand', 'model', 'createdAt']).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  type: z.enum(VEHICLE_TYPES).optional(),
  status: z.enum(['active', 'all']).default('all'),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type VehicleListParams = z.infer<typeof vehicleListSchema>;

export interface Vehicle {
  id: string;
  code: string;
  customer: {
    id: string;
    code: string;
    name: string;
    phone: string;
  };
  name: string;
  type: string;
  plateNumber: string;
  brand: string;
  model: string;
  modelYear: number | null;
  odometerKm: number | null;
  lastServicedAt: string | null;
  nextServiceDueAt: string | null;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleListResponse {
  data: Vehicle[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface VehicleServiceLogEntry {
  id: string;
  code: string;
  status: string;
  title: string;
  issueDescription: string | null;
  requestedAt: string;
  approvedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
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
