export interface AdminDashboardCounts {
  registeredCustomers: number;
  registeredVehicles: number;
  mechanics: number;
  ongoingServices: number;
}

export interface AdminDashboardPendingApproval {
  id: string;
  code: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export interface AdminDashboardRecentCustomer {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  createdAt: string;
}

export interface AdminDashboardRecentVehicle {
  id: string;
  code: string;
  name: string;
  plateNumber: string;
  customer: {
    id: string;
    code: string;
    name: string;
  };
}

export interface AdminDashboardMechanic {
  id: string;
  code: string;
  name: string;
  bay: string | null;
  currentJobs: number;
  maxConcurrentJobs: number;
  isOnDuty: boolean;
  status: string;
}

export interface AdminDashboardData {
  counts: AdminDashboardCounts;
  pendingApprovals: AdminDashboardPendingApproval[];
  recentCustomers: AdminDashboardRecentCustomer[];
  recentVehicles: AdminDashboardRecentVehicle[];
  mechanics: AdminDashboardMechanic[];
}

export interface AdminDashboardResponse {
  data: AdminDashboardData;
}

export interface AdminDashboardCustomerDetail {
  id: string;
  vehicles: Array<{ id: string; code: string; name: string; plateNumber: string }>;
}

export interface AdminMechanicRow {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  email: string;
  specialization: string | null;
  status: string;
}

export interface AdminRecentCustomerRow {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  kind: string;
  city: string | null;
  address: string | null;
  isActive: boolean;
  joinedAt: string;
  primaryVehicle: { id: string; code: string; name: string; plateNumber: string } | null;
}

export interface AdminRecentCustomerListResponse {
  data: AdminRecentCustomerRow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface AdminRecentVehicleRow {
  id: string;
  code: string;
  name: string;
  type: string;
  plateNumber: string;
  brand: string;
  model: string;
  modelYear: number | null;
  lastServicedAt: string | null;
  nextServiceDueAt: string | null;
  customer: { id: string; code: string; name: string; phone: string };
}

export interface AdminRecentVehicleListResponse {
  data: AdminRecentVehicleRow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface AdminMechanicListResponse {
  data: AdminMechanicRow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
