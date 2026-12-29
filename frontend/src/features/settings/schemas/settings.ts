import { z } from 'zod';

const localPhoneRegex = /^(?:9[0-8]\d{8}|01-\d{7})$/;

export interface GarageSettings {
  garageName: string;
  panNumber: string;
  hotlinePhone: string;
  city: string;
  streetAddress: string;
  logoKey: string | null;
  defaultDueDays: number;
  taxPercent: string;
}

export const settingsFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters'),
  phone: z.string().regex(localPhoneRegex, 'Enter a valid Nepali phone number'),
  garageName: z.string().trim().min(2, 'Garage name must be at least 2 characters'),
  panNumber: z.string().trim(),
  hotlinePhone: z.string().trim(),
  city: z.string().trim(),
  streetAddress: z.string().trim(),
});

export type SettingsFormInput = z.infer<typeof settingsFormSchema>;

/** Full PUT body: the hidden defaultDueDays / taxPercent values are preserved from GET. */
export interface UpdateGarageSettingsInput {
  garageName: string;
  panNumber: string;
  hotlinePhone: string;
  city: string;
  streetAddress: string;
  defaultDueDays: number;
  taxPercent: number;
}

/** Fields whose server-side 422 detail paths are mapped onto garage form fields. */
export const GARAGE_SETTINGS_FIELDS: readonly string[] = [
  'garageName',
  'panNumber',
  'hotlinePhone',
  'city',
  'streetAddress',
];
