import { callLLM, type TokenUsage } from '@/lib/llm';
import {
  UIConfigSchema, APIConfigSchema, DBConfigSchema, AuthConfigSchema,
  type UIConfig, type APIConfig, type DBConfig, type AuthConfig,
} from '../schemas/app-config.schema';
import { type Design } from '../schemas/design.schema';
import { MODELS, TOKEN_LIMITS } from '@/lib/constants';
import { type LLMProvider } from '@/lib/api-keys';
import { generateId } from '@/lib/utils';

const SYSTEM_PROMPT = `You are an expert full-stack application generator. Given a system design, you must produce complete, executable configuration schemas for all 4 layers: UI, API, DB, and Auth.

You MUST output valid JSON with this exact top-level structure:
{
  "ui": { ... },
  "api": { ... },
  "db": { ... },
  "auth": { ... }
}

=== UI CONFIG SCHEMA ===
{
  "pages": [
    {
      "id": "unique-string",
      "name": "Display Name",
      "route": "/path",
      "layout": "dashboard|form|list|detail|landing|auth|settings|analytics",
      "requiredRole": "optional-role",
      "isPublic": false,
      "components": [
        {
          "id": "unique-string",
          "type": "navbar|sidebar|form|table|card|chart|stats-grid|hero|modal|button|text|image|list|tabs|detail-view",
          "props": { "title": "string", "columns": [...], "fields": [...], "chartType": "bar|line|pie", etc },
          "dataSource": { "endpoint": "/api/path", "method": "GET" },
          "actions": [{ "label": "string", "type": "navigate|submit|delete|modal|api-call", "target": "string" }]
        }
      ]
    }
  ],
  "theme": {
    "primaryColor": "#hex",
    "secondaryColor": "#hex", 
    "accentColor": "#hex",
    "mode": "dark"
  },
  "navigation": {
    "type": "sidebar|topbar|both",
    "items": [{ "label": "string", "route": "/path", "icon": "emoji", "requiredRole": "optional" }]
  }
}

=== API CONFIG SCHEMA ===
{
  "endpoints": [
    {
      "id": "unique-string",
      "path": "/api/entity-name",
      "method": "GET|POST|PUT|DELETE",
      "entity": "EntityName",
      "action": "list|get|create|update|delete|search|aggregate|custom",
      "requiresAuth": true/false,
      "requiredRole": "optional",
      "requestSchema": { "fieldName": { "type": "string", "required": true, "validation": "optional" } },
      "responseSchema": { "type": "object|array|paginated", "entity": "EntityName" },
      "description": "string"
    }
  ]
}

=== DB CONFIG SCHEMA ===
{
  "tables": [
    {
      "name": "entity_name (lowercase, underscore)",
      "columns": [
        {
          "name": "column_name",
          "type": "string|number|boolean|date|email|text|enum|json|currency|url",
          "required": true/false,
          "unique": false,
          "primaryKey": false,
          "defaultValue": null,
          "enumValues": ["only for enum type"],
          "reference": { "table": "other_table", "column": "id", "onDelete": "cascade|set-null|restrict" }
        }
      ],
      "indexes": [{ "columns": ["col1"], "unique": false }],
      "seedData": [{ "field": "value" }]
    }
  ]
}

=== AUTH CONFIG SCHEMA ===
{
  "enabled": true/false,
  "strategy": "role-based|simple|none",
  "roles": [
    {
      "name": "role_name",
      "displayName": "Display Name",
      "permissions": [{ "resource": "entity_name", "actions": ["create","read","update","delete","manage"] }],
      "isDefault": false
    }
  ],
  "routeGuards": [
    {
      "route": "/path",
      "allowedRoles": ["role1", "role2"],
      "redirectTo": "/login"
    }
  ]
}

CRITICAL RULES:
1. Every component ID must be unique across the entire config
2. Every endpoint ID must be unique  
3. Table names should be lowercase with underscores (e.g., "users", "contact_notes")
4. Every table MUST have an "id" column (primaryKey: true, type: string, required: true, unique: true)
5. Every table MUST have "created_at" and "updated_at" columns (type: date)
6. API endpoint paths must match entity names
7. UI dataSource endpoints must reference valid API paths
8. Form component props should include "fields" array matching the entity's DB columns
9. Table component props should include "columns" array matching the entity's DB columns
10. Include 2-5 seed data records per table for realistic demo
11. Chart components should have "chartType" in props
12. Stats-grid components should have "stats" array in props
13. Generate complete, ready-to-execute configurations - no placeholders`;

export async function generateSchemas(
  design: Design,
  apiKey: string,
  provider?: LLMProvider
): Promise<{ ui: UIConfig; api: APIConfig; db: DBConfig; auth: AuthConfig; usage: TokenUsage }> {
  const userPrompt = `Generate complete, executable configurations for all 4 layers based on this system design:

${JSON.stringify(design, null, 2)}

Produce a JSON object with keys: ui, api, db, auth. Every ID must be unique. Include seed data. Ensure all cross-references are valid.`;

  const { data, usage } = await callLLM({
    apiKey,
    provider,
    model: MODELS.STRONG,
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    maxTokens: TOKEN_LIMITS.SCHEMA,
  });

  const raw = data as Record<string, unknown>;

  // Parse and validate each sub-schema independently
  const uiResult = UIConfigSchema.safeParse(raw.ui);
  const apiResult = APIConfigSchema.safeParse(raw.api);
  const dbResult = DBConfigSchema.safeParse(raw.db);
  const authResult = AuthConfigSchema.safeParse(raw.auth);

  // Fix and retry for any that fail
  const ui = uiResult.success ? uiResult.data : fixAndParseUI(raw.ui);
  const api = apiResult.success ? apiResult.data : fixAndParseAPI(raw.api);
  const db = dbResult.success ? dbResult.data : fixAndParseDB(raw.db);
  const auth = authResult.success ? authResult.data : fixAndParseAuth(raw.auth);

  return { ui, api, db, auth, usage };
}

function fixAndParseUI(raw: unknown): UIConfig {
  const data = (raw || {}) as Record<string, unknown>;
  // Ensure pages array with IDs
  const pages = Array.isArray(data.pages) ? data.pages.map((p: Record<string, unknown>) => ({
    ...p,
    id: p.id || generateId(),
    isPublic: p.isPublic ?? false,
    components: Array.isArray(p.components) ? p.components.map((c: Record<string, unknown>) => ({
      ...c,
      id: c.id || generateId(),
      props: c.props || {},
    })) : [],
  })) : [];

  const result = {
    pages,
    theme: data.theme || { primaryColor: '#6366f1', secondaryColor: '#8b5cf6', accentColor: '#06b6d4', mode: 'dark' },
    navigation: data.navigation || { type: 'sidebar', items: [] },
  };

  return UIConfigSchema.parse(result);
}

function fixAndParseAPI(raw: unknown): APIConfig {
  const data = (raw || {}) as Record<string, unknown>;
  const endpoints = Array.isArray(data.endpoints) ? data.endpoints.map((e: Record<string, unknown>) => ({
    ...e,
    id: e.id || generateId(),
    responseSchema: e.responseSchema || { type: 'object', entity: e.entity || 'unknown' },
  })) : [];

  return APIConfigSchema.parse({ endpoints });
}

function fixAndParseDB(raw: unknown): DBConfig {
  const data = (raw || {}) as Record<string, unknown>;
  const tables = Array.isArray(data.tables) ? data.tables.map((t: Record<string, unknown>) => {
    const columns = Array.isArray(t.columns) ? t.columns : [];
    // Ensure id, created_at, updated_at columns exist
    const hasId = columns.some((c: Record<string, unknown>) => c.name === 'id');
    const hasCreated = columns.some((c: Record<string, unknown>) => c.name === 'created_at');
    const hasUpdated = columns.some((c: Record<string, unknown>) => c.name === 'updated_at');

    const fixedColumns = [...columns];
    if (!hasId) fixedColumns.unshift({ name: 'id', type: 'string', required: true, unique: true, primaryKey: true });
    if (!hasCreated) fixedColumns.push({ name: 'created_at', type: 'date', required: true });
    if (!hasUpdated) fixedColumns.push({ name: 'updated_at', type: 'date', required: true });

    return { ...t, columns: fixedColumns };
  }) : [];

  return DBConfigSchema.parse({ tables });
}

function fixAndParseAuth(raw: unknown): AuthConfig {
  const data = (raw || {}) as Record<string, unknown>;
  return AuthConfigSchema.parse({
    enabled: data.enabled ?? false,
    strategy: data.strategy || 'none',
    roles: Array.isArray(data.roles) ? data.roles.map((r: Record<string, unknown>) => ({
      ...r,
      displayName: r.displayName || r.name || 'Unknown',
      permissions: Array.isArray(r.permissions) ? r.permissions : [],
    })) : [],
    routeGuards: Array.isArray(data.routeGuards) ? data.routeGuards : [],
  });
}
