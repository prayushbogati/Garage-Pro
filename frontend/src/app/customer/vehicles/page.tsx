'use client';

export const dynamic = 'force-dynamic';

import * as React from 'react';
import { VehicleList } from '@/features/vehicles/components/vehicle-list';

export default function CustomerVehiclesPage() {
  return <VehicleList />;
}
