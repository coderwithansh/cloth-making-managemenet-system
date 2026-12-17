import { z } from 'zod';
import { MeasurementUnit } from '@prisma/client';

export const updateTemplateSchema = z
  .object({
    name: z.string().min(2).max(100).trim().optional(),
    description: z.string().max(500).nullable().optional(),
    unit: z.nativeEnum(MeasurementUnit).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const createFieldSchema = z
  .object({
    fieldKey: z
      .string({ required_error: 'fieldKey is required' })
      .regex(/^[a-z0-9_]+$/, 'fieldKey must be snake_case (lowercase letters, numbers, and underscores)')
      .min(2)
      .max(50),
    label: z.string({ required_error: 'label is required' }).min(2).max(100).trim(),
    isRequired: z.boolean().default(true),
    displayOrder: z.number().int().min(0).default(0),
    helpText: z.string().max(300).optional(),
    minVal: z.number().min(0).max(500).optional(),
    maxVal: z.number().min(0).max(500).optional(),
  })
  .strict();

export const updateFieldSchema = z
  .object({
    label: z.string().min(2).max(100).trim().optional(),
    isRequired: z.boolean().optional(),
    displayOrder: z.number().int().min(0).optional(),
    helpText: z.string().max(300).nullable().optional(),
    minVal: z.number().min(0).max(500).nullable().optional(),
    maxVal: z.number().min(0).max(500).nullable().optional(),
  })
  .strict();

export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type CreateFieldInput = z.infer<typeof createFieldSchema>;
export type UpdateFieldInput = z.infer<typeof updateFieldSchema>;
