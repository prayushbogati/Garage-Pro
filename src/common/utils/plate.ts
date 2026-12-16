export function normalizePlateNumber(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, ' ');
}
