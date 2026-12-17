import { z } from 'zod';

export const createCategorySchema = z
  .object({
    name: z
      .string({ required_error: 'Category name is required' })
      .min(2, 'Category name must be at least 2 characters')
      .max(60, 'Category name cannot exceed 60 characters')
      .trim(),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens')
      .optional(),
    description: z.string().max(500, 'Description cannot exceed 500 characters').optional(),
    displayOrder: z.number().int().min(0).default(0).optional(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .min(2, 'Category name must be at least 2 characters')
      .max(60, 'Category name cannot exceed 60 characters')
      .trim()
      .optional(),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens')
      .optional(),
    description: z.string().max(500, 'Description cannot exceed 500 characters').nullable().optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const createSubcategorySchema = z
  .object({
    name: z
      .string({ required_error: 'Subcategory name is required' })
      .min(2, 'Subcategory name must be at least 2 characters')
      .max(60, 'Subcategory name cannot exceed 60 characters')
      .trim(),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens')
      .optional(),
    description: z.string().max(500, 'Description cannot exceed 500 characters').optional(),
    displayOrder: z.number().int().min(0).default(0).optional(),
  })
  .strict();

export const updateSubcategorySchema = z
  .object({
    name: z
      .string()
      .min(2, 'Subcategory name must be at least 2 characters')
      .max(60, 'Subcategory name cannot exceed 60 characters')
      .trim()
      .optional(),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens')
      .optional(),
    description: z.string().max(500, 'Description cannot exceed 500 characters').nullable().optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateSubcategoryInput = z.infer<typeof createSubcategorySchema>;
export type UpdateSubcategoryInput = z.infer<typeof updateSubcategorySchema>;
