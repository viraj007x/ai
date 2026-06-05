import { callLLM, type TokenUsage } from '@/lib/llm';
import { DesignSchema, type Design } from '../schemas/design.schema';
import { type Intent } from '../schemas/intent.schema';
import { MODELS, TOKEN_LIMITS } from '@/lib/constants';
import { type LLMProvider } from '@/lib/api-keys';

const SYSTEM_PROMPT = `You are an expert software architect. Given a structured intent object describing an application, you must produce a complete system design.

You MUST output valid JSON matching this exact schema:
{
  "entities": [
    {
      "name": "string - PascalCase entity name",
      "fields": [
        {
          "name": "string - camelCase field name",
          "type": "one of: string, number, boolean, date, email, url, text, enum, relation, json, currency",
          "required": true/false,
          "unique": true/false (optional),
          "defaultValue": "any (optional)",
          "enumValues": ["strings"] (only if type is enum),
          "relationTo": "string - target entity name" (only if type is relation),
          "relationType": "one of: one-to-one, one-to-many, many-to-many" (only if type is relation)
        }
      ],
      "isAuthEntity": true/false
    }
  ],
  "pages": [
    {
      "name": "string - page display name",
      "route": "string - URL path like /dashboard",
      "layout": "one of: dashboard, form, list, detail, landing, auth, settings, analytics",
      "requiredRole": "string (optional) - role needed to access",
      "isPublic": true/false,
      "components": ["string array - component types needed: navbar, sidebar, form, table, card, chart, stats-grid, hero, modal, button, text"]
    }
  ],
  "apiEndpoints": [
    {
      "path": "string - like /api/contacts",
      "method": "GET, POST, PUT, or DELETE",
      "entity": "string - which entity this operates on",
      "action": "one of: list, get, create, update, delete, search, aggregate, custom",
      "requiresAuth": true/false,
      "requiredRole": "string (optional)",
      "description": "string"
    }
  ],
  "authConfig": {
    "enabled": true/false,
    "strategy": "one of: role-based, simple, none",
    "roles": [
      {
        "name": "string",
        "permissions": ["string array - like contacts:read, contacts:write"],
        "isDefault": true/false
      }
    ],
    "loginPage": true/false
  },
  "navigation": [
    {
      "label": "string",
      "route": "string",
      "icon": "string - emoji icon (optional)",
      "requiredRole": "string (optional)",
      "children": [{"label": "string", "route": "string"}] (optional)
    }
  ]
}

Design rules:
1. Every entity MUST have an "id" field (type: string, required: true, unique: true) as first field
2. Every entity MUST have "createdAt" and "updatedAt" fields (type: date)
3. The User entity (if auth is enabled) must have: id, email, name, password, role fields
4. Create CRUD endpoints (GET list, GET by id, POST create, PUT update, DELETE) for each entity
5. Create pages for: listing entities, creating/editing entities, dashboard/analytics
6. Include a login page if auth is enabled
7. Include a dashboard page with stats-grid and charts
8. Navigation should include all main pages
9. Use sensible defaults for all optional fields
10. Ensure all routes start with /
11. Generate at least 3-5 pages for moderate complexity apps`;

export async function generateDesign(
  intent: Intent,
  apiKey: string,
  provider?: LLMProvider
): Promise<{ design: Design; usage: TokenUsage }> {
  const userPrompt = `Design the complete system architecture for this application:

${JSON.stringify(intent, null, 2)}

Create a comprehensive design with entities, pages, API endpoints, auth configuration, and navigation.`;

  const { data, usage } = await callLLM({
    apiKey,
    provider,
    model: MODELS.STRONG,
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    maxTokens: TOKEN_LIMITS.DESIGN,
  });

  const parsed = DesignSchema.safeParse(data);
  if (!parsed.success) {
    const fixed = fixDesignData(data as Record<string, unknown>);
    const reParsed = DesignSchema.safeParse(fixed);
    if (!reParsed.success) {
      throw new Error(`System design produced invalid output: ${reParsed.error.issues.map(i => i.message).join(', ')}`);
    }
    return { design: reParsed.data, usage };
  }

  return { design: parsed.data, usage };
}

function fixDesignData(data: Record<string, unknown>): Record<string, unknown> {
  const fixed = { ...data };
  if (!Array.isArray(fixed.entities)) fixed.entities = [];
  if (!Array.isArray(fixed.pages)) fixed.pages = [];
  if (!Array.isArray(fixed.apiEndpoints)) fixed.apiEndpoints = [];
  if (!Array.isArray(fixed.navigation)) fixed.navigation = [];
  if (!fixed.authConfig || typeof fixed.authConfig !== 'object') {
    fixed.authConfig = { enabled: false, strategy: 'none', roles: [], loginPage: false };
  }
  return fixed;
}
