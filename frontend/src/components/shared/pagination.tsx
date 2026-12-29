'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Optional noun appended to the summary, e.g. "service requests". */
  itemLabel?: string;
  /** Removes the outer card styling so it can sit inside a table card footer. */
  embedded?: boolean;
  className?: string;
}

type PageItem = number | 'ellipsis';

function getPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  if (page <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (page >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const items: PageItem[] = [];
  sorted.forEach((p, index) => {
    if (index > 0 && p - sorted[index - 1] > 1) {
      items.push('ellipsis');
    }
    items.push(p);
  });
  return items;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  itemLabel,
  embedded = false,
  className,
}: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize) || 1;
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const canPrev = page > 1;
  const canNext = page < totalPages;
  const items = getPageItems(page, totalPages);

  const navButtonClass =
    'inline-flex h-8 items-center justify-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40';

  return (
    <div
      className={cn(
        embedded
          ? 'flex flex-wrap items-center justify-between gap-3 px-5 py-4'
          : 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-table-head/60 px-5 py-3.5',
        className
      )}
    >
      <div className="text-xs text-muted-foreground">
        Showing {start} to {end} of {total}
        {itemLabel ? ` ${itemLabel}` : ''}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={!canPrev}
          aria-label="Previous page"
          className={cn(
            navButtonClass,
            'text-muted-foreground hover:bg-background hover:text-foreground'
          )}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>

        {items.map((item, index) =>
          item === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} className="px-1 text-xs text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
              className={cn(
                navButtonClass,
                'min-w-8 px-2',
                item === page
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground hover:bg-background'
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!canNext}
          aria-label="Next page"
          className={cn(navButtonClass, 'text-foreground hover:bg-background')}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
