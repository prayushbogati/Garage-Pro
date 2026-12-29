'use client';

import * as React from 'react';
import { formatBs, formatBsFromIso } from '@/lib/format/date';

export interface BsDateProps {
  /** AD ISO date string or Date object. */
  date?: string | Date | null;
  /** BS ISO date string returned by the API (`*Bs` fields, e.g. `2081-03-28`). */
  bs?: string | null;
  /** Optional NepaliDate format string (defaults to `D MMMM YYYY`). */
  format?: string;
  className?: string;
}

export function BsDate({ date, bs, format = 'D MMMM YYYY', className }: BsDateProps) {
  let text = '';
  if (bs) {
    text = formatBsFromIso(bs, format);
  } else if (date) {
    text = formatBs(date, format);
  }

  if (!text) {
    return <span className={`text-muted-foreground ${className ?? ''}`}>—</span>;
  }

  const iso = date ? (typeof date === 'string' ? date : date.toISOString()) : undefined;

  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}
