'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface RoleBadgeProps {
  role: 'CUSTOMER' | 'MECHANIC' | 'ADMIN';
  className?: string;
}

const ROLE_CONFIG: Record<RoleBadgeProps['role'], { label: string; className: string }> = {
  CUSTOMER: { label: 'Customer', className: 'bg-muted text-muted-foreground' },
  MECHANIC: { label: 'Mechanic', className: 'bg-info-soft text-info-soft-foreground' },
  ADMIN: { label: 'Admin', className: 'bg-brand-soft text-primary' },
};

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = ROLE_CONFIG[role] ?? { label: role, className: 'bg-muted text-muted-foreground' };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-bold leading-[1.35]',
        config.className,
        className
      )}
    >
      {config.label}
    </span>
  );
}
