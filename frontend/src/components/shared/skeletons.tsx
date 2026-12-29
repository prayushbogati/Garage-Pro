'use client';

import * as React from 'react';

export interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  radius?: string;
}

export function Skeleton({
  className,
  width = '100%',
  height = '1rem',
  radius = '0.375rem',
}: SkeletonProps) {
  return (
    <div
      className={`animate-pulse rounded-md bg-muted/80 ${className ?? ''}`}
      style={{ width, height, borderRadius: radius }}
    />
  );
}

export function SkeletonLine({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={`flex flex-col gap-2 ${className ?? ''}`}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} width={i === count - 1 ? '60%' : '100%'} height="0.875rem" />
      ))}
    </div>
  );
}
