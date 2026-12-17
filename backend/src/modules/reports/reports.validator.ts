import { z } from 'zod';

export const dateRangeReportSchema = z.object({
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export type DateRangeReportInput = z.infer<typeof dateRangeReportSchema>;
