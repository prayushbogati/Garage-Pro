import { z } from 'zod';

const localPhoneRegex = /^(?:9[0-8]\d{8}|01-\d{7})$/;

/** Form-level schema: the phone input holds the number without the fixed +977 prefix. */
export const updateProfileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters'),
  phone: z.string().regex(localPhoneRegex, 'Enter a valid Nepali phone number'),
  city: z.string().trim().max(100).optional(),
  streetAddress: z.string().trim().max(200).optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters').optional(),
  phone: z
    .string()
    .regex(/^\+977(?:9[0-8])\d{8}$|^01-\d{7}$/, 'Enter a valid Nepali phone number')
    .optional(),
  city: z.string().optional(),
  streetAddress: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export type UpdateProfileFormInput = z.infer<typeof updateProfileFormSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface Profile {
  id: string;
  code: string;
  role: string;
  status: string;
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  streetAddress: string | null;
}

export interface ChangePasswordResult {
  changed: boolean;
}

/** Converts an E.164/local phone stored on the profile to the local input value. */
export function toLocalPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone.startsWith('+977') ? phone.slice(4) : phone;
}

/** Converts the local phone input value to the format the backend expects. */
export function toApiPhone(localPhone: string): string {
  const trimmed = localPhone.trim();
  return trimmed.startsWith('01-') ? trimmed : `+977${trimmed}`;
}
