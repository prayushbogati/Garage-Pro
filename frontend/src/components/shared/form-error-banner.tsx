'use client';

import * as React from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FormErrorBannerProps {
  message: string;
  requestId?: string;
  className?: string;
}

export function FormErrorBanner({ message, requestId, className }: FormErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-danger-soft px-3.5 py-2.5 text-sm text-danger-soft-foreground',
        className
      )}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
      <div className="min-w-0">
        <p className="leading-5">{message}</p>
        {requestId && (
          <p className="mt-0.5 font-mono text-[11px] leading-4 opacity-80">Ref: {requestId}</p>
        )}
      </div>
    </div>
  );
}
