'use client';

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  className?: string;
}

/**
 * The Garage Pro badge shown in the portal headers and sidebars.
 * Uses the raster badge cropped from the design images (public/images/garage-pro-logo.png).
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex h-10 w-10 shrink-0 overflow-hidden rounded-[10px] bg-cream shadow-sm',
        className
      )}
    >
      <Image
        src="/images/garage-pro-logo.png"
        alt=""
        width={263}
        height={256}
        priority
        className="h-full w-full object-cover"
      />
    </span>
  );
}
