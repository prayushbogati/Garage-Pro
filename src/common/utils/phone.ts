export function normalizeNepalPhone(value: string): string {
  const digits = value.trim().replace(/[\s()-]/g, '');
  if (/^977\d{10}$/.test(digits)) return `+${digits}`;
  if (/^0\d{9}$/.test(digits)) return `+977${digits.slice(1)}`;
  if (
    /^98\d{8}$/.test(digits) ||
    /^97\d{8}$/.test(digits) ||
    /^96\d{8}$/.test(digits) ||
    /^95\d{8}$/.test(digits) ||
    /^94\d{8}$/.test(digits) ||
    /^93\d{8}$/.test(digits) ||
    /^92\d{8}$/.test(digits) ||
    /^91\d{8}$/.test(digits) ||
    /^90\d{8}$/.test(digits)
  ) {
    return `+977${digits}`;
  }
  if (/^01-\d{7}$/.test(value.trim())) return value.trim();
  return digits.startsWith('+') ? digits : `+977${digits}`;
}
