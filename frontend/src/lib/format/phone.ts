const NEPALI_MOBILE_PREFIXES = ['98', '97', '96', '95', '94', '93', '92', '91', '90'];

export function normalisePhone(raw: string): string {
  const phone = raw.trim();
  if (phone.startsWith('+977')) {
    return phone;
  }
  if (phone.startsWith('977')) {
    return `+${phone}`;
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('977') && digits.length === 13) {
    return `+${digits}`;
  }
  if (NEPALI_MOBILE_PREFIXES.some((p) => digits.startsWith(p)) && digits.length === 10) {
    return `+977${digits}`;
  }
  return phone;
}

export function isValidNepaliMobile(phone: string): boolean {
  const e164 = normalisePhone(phone);
  return /^\+977(?:98|97|96|95|94|93|92|91|90)\d{8}$/.test(e164);
}

export function isValidNepaliLandline(phone: string): boolean {
  return /^01-\d{7}$/.test(phone.trim());
}

/** Converts a stored Nepali phone (`+97798...` or `01-...`) to the local form input value. */
export function toLocalPhoneInput(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone.startsWith('+977') ? phone.slice(4) : phone;
}

/**
 * Converts a local admin-form phone value to the API format.
 * Mobile 10-digit values become E.164 (`+977...`); landline `01-xxxxxxx` stays as-is.
 */
export function toApiNepaliPhone(localPhone: string): string {
  const trimmed = localPhone.trim();
  if (trimmed.startsWith('+977')) return trimmed;
  if (trimmed.startsWith('01-')) return trimmed;
  return `+977${trimmed}`;
}

/** Admin form validation: 10-digit Nepali mobile (`9[0-8]...`) or landline `01-xxxxxxx`. */
export function isValidNepaliPhoneInput(localPhone: string): boolean {
  const trimmed = localPhone.trim();
  return /^9[0-8]\d{8}$/.test(trimmed) || /^01-\d{7}$/.test(trimmed);
}
