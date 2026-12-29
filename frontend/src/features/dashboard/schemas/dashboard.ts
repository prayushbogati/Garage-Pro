export interface DashboardServiceRequest {
  id: string;
  code: string;
  status: string;
  displayStatus: string;
  title: string;
  requestedAt: string;
  completedAt: string | null;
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
}

export interface DashboardServiceRequestListResponse {
  data: DashboardServiceRequest[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface DashboardVehicleLookup {
  id: string;
  code: string;
  name: string;
  type: string;
}

export interface DashboardVehicleListResponse {
  data: DashboardVehicleLookup[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
