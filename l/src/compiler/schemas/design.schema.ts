import { z } from 'zod';

export const FieldSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'date', 'email', 'url', 'text', 'enum', 'relation', 'json', 'currency']),
  required: z.boolean(),
  unique: z.boolean().optional(),
  defaultValue: z.any().optional(),
  enumValues: z.array(z.string()).optional(),
  relationTo: z.string().optional(),
  relationType: z.enum(['one-to-one', 'one-to-many', 'many-to-many']).optional(),
});

export const EntityDesignSchema = z.object({
  name: z.string(),
  fields: z.array(FieldSchema),
  isAuthEntity: z.boolean().optional(),
});

export const PageDesignSchema = z.object({
  name: z.string(),
  route: z.string(),
  layout: z.enum(['dashboard', 'form', 'list', 'detail', 'landing', 'auth', 'settings', 'analytics']),
  requiredRole: z.string().optional(),
  isPublic: z.boolean(),
  components: z.array(z.string()),
});

export const EndpointDesignSchema = z.object({
  path: z.string(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE']),
  entity: z.string(),
  action: z.enum(['list', 'get', 'create', 'update', 'delete', 'search', 'aggregate', 'custom']),
  requiresAuth: z.boolean(),
  requiredRole: z.string().optional(),
  description: z.string(),
});

export const AuthDesignSchema = z.object({
  enabled: z.boolean(),
  strategy: z.enum(['role-based', 'simple', 'none']),
  roles: z.array(z.object({
    name: z.string(),
    permissions: z.array(z.string()),
    isDefault: z.boolean().optional(),
  })),
  loginPage: z.boolean(),
});

export const NavItemSchema = z.object({
  label: z.string(),
  route: z.string(),
  icon: z.string().optional(),
  requiredRole: z.string().optional(),
  children: z.array(z.object({
    label: z.string(),
    route: z.string(),
  })).optional(),
});

export const DesignSchema = z.object({
  entities: z.array(EntityDesignSchema),
  pages: z.array(PageDesignSchema),
  apiEndpoints: z.array(EndpointDesignSchema),
  authConfig: AuthDesignSchema,
  navigation: z.array(NavItemSchema),
});

export type Design = z.infer<typeof DesignSchema>;
export type EntityDesign = z.infer<typeof EntityDesignSchema>;
export type PageDesign = z.infer<typeof PageDesignSchema>;
export type EndpointDesign = z.infer<typeof EndpointDesignSchema>;
