import { z } from 'zod';
import { StitchingStage, TaskStatus, AlterationStatus } from '@prisma/client';

export const createStitchingTaskSchema = z.object({
  orderId: z.string().uuid('Invalid order ID'),
  stage: z.nativeEnum(StitchingStage, {
    errorMap: () => ({ message: 'Stage must be CUTTING, STITCHING, or FINISHING' }),
  }),
  assignedTailorName: z.string().trim().max(100).optional(),
  estimatedHours: z.coerce.number().min(0, 'Estimated hours cannot be negative').optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateStitchingTaskSchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  assignedTailorName: z.string().trim().max(100).optional(),
  estimatedHours: z.coerce.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const recordQualityCheckSchema = z
  .object({
    orderId: z.string().uuid('Invalid order ID'),
    isPassed: z.boolean(),
    checklistResults: z.record(z.union([z.boolean(), z.string()])),
    failureReason: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.isPassed) {
      if (!data.failureReason || data.failureReason.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A failure reason of at least 3 characters is required when a quality check fails',
          path: ['failureReason'],
        });
      }
    }
  });

export const createAlterationRequestSchema = z.object({
  orderId: z.string().uuid('Invalid order ID'),
  requestReason: z.string().trim().min(5, 'Alteration reason must be at least 5 characters'),
});

export const updateAlterationStatusSchema = z.object({
  status: z.nativeEnum(AlterationStatus, {
    errorMap: () => ({ message: 'Invalid alteration status' }),
  }),
  alterationFee: z.coerce.number().min(0, 'Alteration fee cannot be negative').optional(),
  resolutionNotes: z.string().trim().max(500).optional(),
});

export const queryTasksSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  orderId: z.string().uuid().optional(),
  stage: z.nativeEnum(StitchingStage).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  assignedTailorName: z.string().trim().optional(),
});

export const queryAlterationsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  orderId: z.string().uuid().optional(),
  status: z.nativeEnum(AlterationStatus).optional(),
});

export type CreateStitchingTaskInput = z.infer<typeof createStitchingTaskSchema>;
export type UpdateStitchingTaskInput = z.infer<typeof updateStitchingTaskSchema>;
export type RecordQualityCheckInput = z.infer<typeof recordQualityCheckSchema>;
export type CreateAlterationRequestInput = z.infer<typeof createAlterationRequestSchema>;
export type UpdateAlterationStatusInput = z.infer<typeof updateAlterationStatusSchema>;
export type QueryTasksInput = z.infer<typeof queryTasksSchema>;
export type QueryAlterationsInput = z.infer<typeof queryAlterationsSchema>;
