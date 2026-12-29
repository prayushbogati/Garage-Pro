'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { MechanicTasks } from '@/features/mechanic-tasks/components/mechanic-tasks';

export default function MechanicDashboardPage() {
  return (
    <Suspense fallback={null}>
      <MechanicTasks />
    </Suspense>
  );
}
