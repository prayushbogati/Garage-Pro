export function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatDateInput(date: Date): string {
  return date.toISOString().split('T')[0];
}
