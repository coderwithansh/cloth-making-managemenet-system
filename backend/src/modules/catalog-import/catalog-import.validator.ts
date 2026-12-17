import { z } from 'zod';

export const importRowSchema = z.object({
  name: z
    .string({ required_error: 'Garment name is required' })
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name cannot exceed 120 characters')
    .trim(),
  sku: z
    .string({ required_error: 'SKU is required' })
    .min(3, 'SKU must be at least 3 characters')
    .max(40, 'SKU cannot exceed 40 characters')
    .toUpperCase()
    .trim(),
  category: z
    .string({ required_error: 'Category is required' })
    .min(1, 'Category cannot be empty')
    .trim(),
  subcategory: z
    .string({ required_error: 'Subcategory is required' })
    .min(1, 'Subcategory cannot be empty')
    .trim(),
  description: z.string().max(2000).optional().or(z.literal('')),
  stitchingPrice: z.coerce
    .number({ required_error: 'Stitching price must be a valid number' })
    .min(0, 'Stitching price cannot be negative'),
  estimatedDays: z.coerce
    .number()
    .int('Estimated days must be an integer')
    .min(1, 'Estimated turnaround must be at least 1 day')
    .default(3),
  imageUrl: z.string().url('Invalid image URL format').optional().or(z.literal('')),
});

export const commitImportSchema = z
  .object({
    importId: z.string({ required_error: 'importId is required' }).uuid('Invalid import ID'),
    mode: z.enum(['all-or-nothing', 'partial']).default('partial'),
  })
  .strict();

export type ImportRowInput = z.infer<typeof importRowSchema>;
export type CommitImportInput = z.infer<typeof commitImportSchema>;
