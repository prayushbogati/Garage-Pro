export function formatMoney(amount: string | number, currency = 'NPR'): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (Number.isNaN(value)) return 'Rs. 0';
  const formatted = new Intl.NumberFormat('en-NP', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/^NPR\s*/, 'Rs. ');
  // Drop decimals when they are zero (e.g. "Rs. 4,850.00" → "Rs. 4,850")
  return formatted.replace(/\.00$/, '');
}

export function formatMoneyPlain(amount: string | number): string {
  return formatMoney(amount).replace(/^Rs\.\s*/, '');
}
