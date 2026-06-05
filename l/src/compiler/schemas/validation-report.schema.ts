import { z } from 'zod';

export const ValidationErrorSchema = z.object({
  id: z.string(),
  layer: z.enum(['ui', 'api', 'db', 'auth', 'cross-layer']),
  severity: z.enum(['error', 'warning', 'info']),
  rule: z.string(),
  message: z.string(),
  path: z.string().optional(),
  suggestion: z.string().optional(),
});

export const ValidationReportSchema = z.object({
  valid: z.boolean(),
  errors: z.array(ValidationErrorSchema),
  warnings: z.array(ValidationErrorSchema),
  score: z.number(),
  checkedRules: z.number(),
  passedRules: z.number(),
});

export type ValidationError = z.infer<typeof ValidationErrorSchema>;
export type ValidationReport = z.infer<typeof ValidationReportSchema>;
