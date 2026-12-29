'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FilterTab {
  value: string;
  label: string;
  count?: number;
}

export interface FilterTabsProps {
  tabs: FilterTab[];
  active: string;
  onChange: (value: string) => void;
  /** `pill` = red active pill (service filters); `segmented` = white active segment (tabs in cards/modals). */
  variant?: 'pill' | 'segmented';
  className?: string;
}

export function FilterTabs({
  tabs,
  active,
  onChange,
  variant = 'pill',
  className,
}: FilterTabsProps) {
  const isSegmented = variant === 'segmented';

  return (
    <div
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-secondary/70 p-1',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            aria-pressed={isActive}
            className={cn(
              'inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1',
              isActive
                ? isSegmented
                  ? 'bg-background text-foreground shadow-sm'
                  : 'bg-primary text-primary-foreground shadow-sm'
                : isSegmented
                  ? 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
                  : 'text-foreground/80 hover:bg-background/70 hover:text-foreground'
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn('ml-1.5 tabular-nums', isActive ? 'opacity-80' : 'opacity-70')}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
