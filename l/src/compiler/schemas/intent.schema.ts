import { z } from 'zod';

export const FeatureSchema = z.object({
  name: z.string(),
  description: z.string(),
  priority: z.enum(['must-have', 'nice-to-have']),
  category: z.enum(['auth', 'crud', 'ui', 'analytics', 'payment', 'notification', 'integration', 'other']),
});

export const RoleSchema = z.object({
  name: z.string(),
  description: z.string(),
});

export const BusinessRuleSchema = z.object({
  rule: z.string(),
  affectedEntities: z.array(z.string()),
  type: z.enum(['access-control', 'data-validation', 'workflow', 'pricing', 'other']),
});

export const AmbiguitySchema = z.object({
  issue: z.string(),
  resolution: z.string(),
  assumption: z.string(),
});

export const IntentSchema = z.object({
  appName: z.string(),
  appType: z.enum(['crm', 'ecommerce', 'dashboard', 'social', 'saas', 'productivity', 'healthcare', 'education', 'other']),
  description: z.string(),
  features: z.array(FeatureSchema),
  entities: z.array(z.string()),
  roles: z.array(RoleSchema),
  businessRules: z.array(BusinessRuleSchema),
  ambiguities: z.array(AmbiguitySchema),
  complexity: z.enum(['simple', 'moderate', 'complex']),
});

export type Intent = z.infer<typeof IntentSchema>;
export type Feature = z.infer<typeof FeatureSchema>;
export type BusinessRule = z.infer<typeof BusinessRuleSchema>;
export type Ambiguity = z.infer<typeof AmbiguitySchema>;
