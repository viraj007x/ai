import { z } from 'zod';

// ── UI Config ──────────────────────────────────────────
export const ComponentActionSchema = z.object({
  label: z.string(),
  type: z.enum(['navigate', 'submit', 'delete', 'modal', 'api-call', 'custom']),
  target: z.string(),
});

export const DataSourceSchema = z.object({
  endpoint: z.string(),
  method: z.string(),
});

export const UIComponentSchema = z.object({
  id: z.string(),
  type: z.enum(['navbar', 'sidebar', 'form', 'table', 'card', 'chart', 'stats-grid', 'hero', 'modal', 'button', 'text', 'image', 'list', 'tabs', 'detail-view']),
  props: z.record(z.string(), z.any()).optional(),
  children: z.array(z.any()).optional(),
  dataSource: DataSourceSchema.optional(),
  actions: z.array(ComponentActionSchema).optional(),
});

export const UIPageSchema = z.object({
  id: z.string(),
  name: z.string(),
  route: z.string(),
  layout: z.enum(['dashboard', 'form', 'list', 'detail', 'landing', 'auth', 'settings', 'analytics']),
  requiredRole: z.string().optional(),
  isPublic: z.boolean(),
  components: z.array(UIComponentSchema),
});

export const ThemeSchema = z.object({
  primaryColor: z.string(),
  secondaryColor: z.string(),
  accentColor: z.string(),
  mode: z.enum(['dark', 'light']),
});

export const NavItemConfigSchema = z.object({
  label: z.string(),
  route: z.string(),
  icon: z.string().optional(),
  requiredRole: z.string().optional(),
});

export const NavigationConfigSchema = z.object({
  type: z.enum(['sidebar', 'topbar', 'both']),
  items: z.array(NavItemConfigSchema),
});

export const UIConfigSchema = z.object({
  pages: z.array(UIPageSchema),
  theme: ThemeSchema,
  navigation: NavigationConfigSchema,
});

// ── API Config ─────────────────────────────────────────
export const RequestFieldSchema = z.object({
  type: z.string(),
  required: z.boolean(),
  validation: z.string().optional(),
});

export const ResponseSchemaSchema = z.object({
  type: z.enum(['object', 'array', 'paginated']),
  entity: z.string(),
});

export const APIEndpointSchema = z.object({
  id: z.string(),
  path: z.string(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE']),
  entity: z.string(),
  action: z.enum(['list', 'get', 'create', 'update', 'delete', 'search', 'aggregate', 'custom']),
  requiresAuth: z.boolean(),
  requiredRole: z.string().optional(),
  requestSchema: z.record(z.string(), RequestFieldSchema).optional(),
  responseSchema: ResponseSchemaSchema,
  description: z.string(),
});

export const APIConfigSchema = z.object({
  endpoints: z.array(APIEndpointSchema),
});

// ── DB Config ──────────────────────────────────────────
export const ColumnReferenceSchema = z.object({
  table: z.string(),
  column: z.string(),
  onDelete: z.enum(['cascade', 'set-null', 'restrict']).optional(),
});

export const DBColumnSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'date', 'email', 'text', 'enum', 'json', 'currency', 'url']),
  required: z.boolean(),
  unique: z.boolean().optional(),
  primaryKey: z.boolean().optional(),
  defaultValue: z.any().optional(),
  enumValues: z.array(z.string()).optional(),
  reference: ColumnReferenceSchema.optional(),
});

export const DBIndexSchema = z.object({
  columns: z.array(z.string()),
  unique: z.boolean().optional(),
});

export const DBTableSchema = z.object({
  name: z.string(),
  columns: z.array(DBColumnSchema),
  indexes: z.array(DBIndexSchema).optional(),
  seedData: z.array(z.record(z.string(), z.any())).optional(),
});

export const DBConfigSchema = z.object({
  tables: z.array(DBTableSchema),
});

// ── Auth Config ────────────────────────────────────────
export const PermissionSchema = z.object({
  resource: z.string(),
  actions: z.array(z.enum(['create', 'read', 'update', 'delete', 'manage'])),
});

export const AuthRoleSchema = z.object({
  name: z.string(),
  displayName: z.string(),
  permissions: z.array(PermissionSchema),
  isDefault: z.boolean().optional(),
});

export const RouteGuardSchema = z.object({
  route: z.string(),
  allowedRoles: z.array(z.string()),
  redirectTo: z.string().optional(),
});

export const AuthConfigSchema = z.object({
  enabled: z.boolean(),
  strategy: z.enum(['role-based', 'simple', 'none']),
  roles: z.array(AuthRoleSchema),
  routeGuards: z.array(RouteGuardSchema),
});

// ── Combined App Config ────────────────────────────────
export const AppMetadataSchema = z.object({
  appName: z.string(),
  version: z.string(),
  generatedAt: z.string(),
  compilationId: z.string(),
});

export const AppConfigSchema = z.object({
  ui: UIConfigSchema,
  api: APIConfigSchema,
  db: DBConfigSchema,
  auth: AuthConfigSchema,
  metadata: AppMetadataSchema,
});

export type UIConfig = z.infer<typeof UIConfigSchema>;
export type APIConfig = z.infer<typeof APIConfigSchema>;
export type DBConfig = z.infer<typeof DBConfigSchema>;
export type AuthConfig = z.infer<typeof AuthConfigSchema>;
export type AppConfig = z.infer<typeof AppConfigSchema>;
export type UIComponent = z.infer<typeof UIComponentSchema>;
export type UIPage = z.infer<typeof UIPageSchema>;
export type APIEndpoint = z.infer<typeof APIEndpointSchema>;
export type DBTable = z.infer<typeof DBTableSchema>;
export type DBColumn = z.infer<typeof DBColumnSchema>;
export type AuthRole = z.infer<typeof AuthRoleSchema>;
