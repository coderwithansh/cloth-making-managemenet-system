import { z } from 'zod';
import { MeasurementUnit } from '@prisma/client';

export const measurementValueSchema = z.object({
  fieldId: z.string({ required_error: 'fieldId is required' }).uuid('Invalid field ID'),
  value: z.coerce.number({ required_error: 'value must be a valid number' }).min(0.5).max(300),
  notes: z.string().max(300).optional(),
});

export const saveMeasurementSchema = z
  .object({
    templateId: z.string({ required_error: 'templateId is required' }).uuid('Invalid template ID'),
    profileName: z
      .string({ required_error: 'Profile name is required' })
      .min(2, 'Profile name must be at least 2 characters')
      .max(80, 'Profile name cannot exceed 80 characters')
      .trim(),
    unit: z.nativeEnum(MeasurementUnit).default(MeasurementUnit.INCHES),
    notes: z.string().max(1000).optional(),
    values: z
      .array(measurementValueSchema)
      .min(1, 'At least one measurement value must be provided'),
  })
  .strict();

export const updateMeasurementSchema = z
  .object({
    profileName: z.string().min(2).max(80).trim().optional(),
    unit: z.nativeEnum(MeasurementUnit).optional(),
    notes: z.string().max(1000).nullable().optional(),
    values: z.array(measurementValueSchema).optional(),
  })
  .strict();

export type MeasurementValueInput = z.infer<typeof measurementValueSchema>;
export type SaveMeasurementInput = z.infer<typeof saveMeasurementSchema>;
export type UpdateMeasurementInput = z.infer<typeof updateMeasurementSchema>;
