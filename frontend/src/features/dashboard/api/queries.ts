const DASHBOARD_ALL = ['dashboard'] as const;

export const dashboardKeys = {
  all: DASHBOARD_ALL,
  customerRequests: (params: Record<string, string>) =>
    [...DASHBOARD_ALL, 'customer-requests', params] as const,
  vehicles: [...DASHBOARD_ALL, 'customer-vehicles'] as const,
  admin: [...DASHBOARD_ALL, 'admin'] as const,
  adminCustomerDetail: (id: string) => [...DASHBOARD_ALL, 'admin-customer-detail', id] as const,
  adminMechanics: [...DASHBOARD_ALL, 'admin-mechanics'] as const,
  adminRecentCustomers: [...DASHBOARD_ALL, 'admin-recent-customers'] as const,
  adminRecentVehicles: [...DASHBOARD_ALL, 'admin-recent-vehicles'] as const,
} as const;
