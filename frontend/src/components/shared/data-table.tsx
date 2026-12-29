'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { EmptyState } from './empty-state';

export interface DataTableProps<T> {
  columns: Array<{
    key: string & PropertyKey;
    header: string;
    render?: (value: unknown, row: T) => React.ReactNode;
    className?: string;
  }>;
  data: T[];
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  rowKey?: (row: T, index: number) => string | number;
  /** Optional footer rendered inside the table card (e.g. an embedded Pagination). */
  footer?: React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  loading,
  empty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  rowKey = (_row: T, i: number) => i,
  footer,
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-border bg-card shadow-sm',
          className
        )}
      >
        <div className="h-[52px] border-b border-border bg-table-head" />
        <div className="flex flex-col gap-3 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (empty || data.length === 0) {
    return (
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-border bg-card shadow-sm',
          className
        )}
      >
        <EmptyState
          title={emptyTitle ?? 'No records found'}
          description={emptyDescription ?? 'There is nothing to show here yet.'}
          action={emptyAction}
          className="px-6 py-12"
        />
      </div>
    );
  }

  return (
    <div
      className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-sm', className)}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-table-head">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap px-5 py-3.5 text-left font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground',
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((row, i) => (
              <tr key={rowKey(row, i)} className="bg-card transition-colors hover:bg-surface/80">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn('px-5 py-4 align-middle text-sm text-foreground', col.className)}
                  >
                    {col.render
                      ? col.render((row as unknown as Record<string, unknown>)[col.key], row)
                      : String((row as unknown as Record<string, unknown>)[col.key] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer && <div className="border-t border-border bg-table-head/40">{footer}</div>}
    </div>
  );
}
