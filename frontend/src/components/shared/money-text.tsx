'use client';

import * as React from 'react';
import { formatMoney } from '@/lib/format/money';

export interface MoneyTextProps {
  amount: string | number;
  className?: string;
  plain?: boolean;
}

export function MoneyText({ amount, className, plain }: MoneyTextProps) {
  const value = plain ? formatMoneyPlain(amount) : formatMoney(amount);
  return <span className={`font-mono tabular-nums ${className ?? ''}`}>{value}</span>;
}

export function formatMoneyPlain(amount: string | number): string {
  return formatMoney(amount).replace(/^Rs\.\s*/, '');
}
