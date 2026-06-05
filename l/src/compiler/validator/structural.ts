import { AppConfigSchema, type AppConfig } from '../schemas/app-config.schema';
import { type ValidationError } from '../schemas/validation-report.schema';
import { generateId } from '@/lib/utils';

export function validateStructural(config: unknown): { parsed: AppConfig | null; errors: ValidationError[] } {
  const result = AppConfigSchema.safeParse(config);

  if (result.success) {
    return { parsed: result.data, errors: [] };
  }

  const errors: ValidationError[] = result.error.issues.map((issue) => {
    const path = issue.path.join('.');
    const layer = inferLayer(path);
    return {
      id: generateId(),
      layer,
      severity: 'error' as const,
      rule: 'structural_validation',
      message: `${issue.message} at ${path}`,
      path,
      suggestion: getSuggestion(issue),
    };
  });

  // Attempt lenient parse — parse individual layers
  let parsed: AppConfig | null = null;
  try {
    const raw = config as Record<string, unknown>;
    parsed = {
      ui: AppConfigSchema.shape.ui.parse(raw?.ui ?? { pages: [], theme: { primaryColor: '#6366f1', secondaryColor: '#8b5cf6', accentColor: '#06b6d4', mode: 'dark' }, navigation: { type: 'sidebar', items: [] } }),
      api: AppConfigSchema.shape.api.parse(raw?.api ?? { endpoints: [] }),
      db: AppConfigSchema.shape.db.parse(raw?.db ?? { tables: [] }),
      auth: AppConfigSchema.shape.auth.parse(raw?.auth ?? { enabled: false, strategy: 'none', roles: [], routeGuards: [] }),
      metadata: AppConfigSchema.shape.metadata.parse(raw?.metadata ?? { appName: 'App', version: '1.0.0', generatedAt: new Date().toISOString(), compilationId: generateId() }),
    };
  } catch {
    // Can't even do lenient parse
  }

  return { parsed, errors };
}

function inferLayer(path: string): ValidationError['layer'] {
  if (path.startsWith('ui')) return 'ui';
  if (path.startsWith('api')) return 'api';
  if (path.startsWith('db')) return 'db';
  if (path.startsWith('auth')) return 'auth';
  return 'cross-layer';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSuggestion(issue: any): string {
  const code = String(issue.code || '');
  switch (code) {
    case 'invalid_type': return 'Check the type of this field matches the schema';
    case 'invalid_enum_value': return 'Use one of the allowed enum values';
    case 'too_small': return 'This array or string needs more items/characters';
    case 'unrecognized_keys': return 'Remove unrecognized fields';
    default: return 'Review this field against the schema definition';
  }
}
