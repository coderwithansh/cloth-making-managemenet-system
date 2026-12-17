import { z } from 'zod';

export const createAddressSchema = z
  .object({
    recipient: z.string().min(2).max(100).trim().optional(),
    phone: z
      .string({ required_error: 'Phone number is required' })
      .regex(/^[0-9+()-\s]{7,20}$/, 'Invalid phone number format')
      .trim(),
    addressLine1: z
      .string({ required_error: 'Address line 1 is required' })
      .min(3, 'Address line 1 must be at least 3 characters')
      .max(200, 'Address line 1 cannot exceed 200 characters')
      .trim(),
    addressLine2: z.string().max(200).trim().optional(),
    city: z
      .string({ required_error: 'City is required' })
      .min(2, 'City must be at least 2 characters')
      .max(100)
      .trim(),
    state: z
      .string({ required_error: 'State is required' })
      .min(2, 'State must be at least 2 characters')
      .max(100)
      .trim(),
    postalCode: z
      .string({ required_error: 'Postal / PIN code is required' })
      .min(4, 'Postal code must be at least 4 characters')
      .max(12, 'Postal code cannot exceed 12 characters')
      .trim(),
    landmark: z.string().max(150).trim().optional(),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const updateAddressSchema = z
  .object({
    recipient: z.string().min(2).max(100).trim().optional(),
    phone: z.string().regex(/^[0-9+()-\s]{7,20}$/, 'Invalid phone number format').trim().optional(),
    addressLine1: z.string().min(3).max(200).trim().optional(),
    addressLine2: z.string().max(200).trim().nullable().optional(),
    city: z.string().min(2).max(100).trim().optional(),
    state: z.string().min(2).max(100).trim().optional(),
    postalCode: z.string().min(4).max(12).trim().optional(),
    landmark: z.string().max(150).trim().nullable().optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
