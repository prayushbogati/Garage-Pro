import { z } from 'zod';

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

const PHONE_REGEX = /^(?:9[0-8]\d{8}|01-\d{7})$/;

export const completeProfileSchema = z.object({
  phone: z.string().regex(PHONE_REGEX, 'Enter a valid 10-digit Nepali mobile number'),
  fullName: z.string().max(120, 'Name is too long').optional(),
  city: z.string().max(80, 'City is too long').optional(),
  streetAddress: z.string().max(200, 'Address is too long').optional(),
});

export type CompleteProfileValues = z.infer<typeof completeProfileSchema>;
