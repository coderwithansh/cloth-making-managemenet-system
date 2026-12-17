import { z } from 'zod';

export const createDesignSchema = z
  .object({
    name: z
      .string({ required_error: 'Design name is required' })
      .min(2, 'Name must be at least 2 characters')
      .max(120, 'Name cannot exceed 120 characters')
      .trim(),
    sku: z
      .string({ required_error: 'SKU is required' })
      .min(3, 'SKU must be at least 3 characters')
      .max(40, 'SKU cannot exceed 40 characters')
      .toUpperCase()
      .trim(),
    description: z.string().max(2000, 'Description cannot exceed 2000 characters').optional().nullable(),
    categoryId: z.string({ required_error: 'Category is required' }).uuid('Invalid category ID'),
    subcategoryId: z
      .string()
      .uuid('Invalid subcategory ID')
      .optional()
      .or(z.literal(''))
      .nullable(),
    stitchingPrice: z.coerce
      .number({ required_error: 'Stitching price is required' })
      .min(0, 'Stitching price cannot be negative'),
    estimatedDays: z.coerce
      .number()
      .int()
      .min(1, 'Estimated turnaround must be at least 1 day')
      .default(3),
    isActive: z.coerce.boolean().default(true),
  });

export const updateDesignSchema = z
  .object({
    name: z.string().min(2).max(120).trim().optional(),
    sku: z.string().min(3).max(40).toUpperCase().trim().optional(),
    description: z.string().max(2000).nullable().optional(),
    categoryId: z.string().uuid().optional(),
    subcategoryId: z.string().uuid().optional().or(z.literal('')).nullable(),
    stitchingPrice: z.coerce.number().min(0).optional(),
    estimatedDays: z.coerce.number().int().min(1).optional(),
    isActive: z.coerce.boolean().optional(),
  });

export const queryDesignsSchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  subcategoryId: z.string().uuid().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  isActive: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['createdAt', 'stitchingPrice', 'name', 'estimatedDays']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateDesignInput = z.infer<typeof createDesignSchema>;
export type UpdateDesignInput = z.infer<typeof updateDesignSchema>;
export type QueryDesignsInput = z.infer<typeof queryDesignsSchema>;
