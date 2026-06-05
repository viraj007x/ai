import { type AppConfig } from '../schemas/app-config.schema';
import { type ValidationError } from '../schemas/validation-report.schema';
import { generateId } from '@/lib/utils';

/**
 * Auto-repair applies deterministic fixes for common issues.
 * No LLM call needed — these are rule-based transforms.
 */
export function autoRepair(
  config: AppConfig,
  errors: ValidationError[]
): { config: AppConfig; fixed: string[]; remaining: ValidationError[] } {
  const fixed: string[] = [];
  const remaining: ValidationError[] = [];
  let repaired = JSON.parse(JSON.stringify(config)) as AppConfig;

  for (const error of errors) {
    let wasFixed = false;

    switch (error.rule) {
      case 'table_has_primary_key': {
        const tableName = extractTableName(error.path || '');
        const table = repaired.db.tables.find(t => t.name === tableName);
        if (table) {
          table.columns.unshift({
            name: 'id',
            type: 'string',
            required: true,
            unique: true,
            primaryKey: true,
          });
          wasFixed = true;
        }
        break;
      }

      case 'enum_has_values': {
        const tableName = extractTableName(error.path || '');
        const colName = extractColumnName(error.path || '');
        const table = repaired.db.tables.find(t => t.name === tableName);
        if (table) {
          const col = table.columns.find(c => c.name === colName);
          if (col && col.type === 'enum') {
            col.enumValues = ['option1', 'option2', 'option3'];
            wasFixed = true;
          }
        }
        break;
      }

      case 'nav_routes_match_pages': {
        // Remove orphan nav items
        const pageRoutes = new Set(repaired.ui.pages.map(p => p.route));
        repaired.ui.navigation.items = repaired.ui.navigation.items.filter(
          item => pageRoutes.has(item.route)
        );
        wasFixed = true;
        break;
      }

      case 'protected_route_has_guard': {
        // Add missing route guards
        const routeMatch = error.message.match(/Page "([^"]+)"/);
        const roleMatch = error.message.match(/role "([^"]+)"/);
        if (routeMatch && roleMatch) {
          const page = repaired.ui.pages.find(p => p.name === routeMatch[1]);
          if (page) {
            repaired.auth.routeGuards.push({
              route: page.route,
              allowedRoles: [roleMatch[1]],
              redirectTo: '/login',
            });
            wasFixed = true;
          }
        }
        break;
      }

      case 'page_access_defined': {
        // For non-public pages without role, set to any authenticated
        const pageId = extractPageId(error.path || '');
        const page = repaired.ui.pages.find(p => p.id === pageId);
        if (page && config.auth.roles.length > 0) {
          // Don't modify role requirement, just note it
          wasFixed = false;
        }
        break;
      }
    }

    if (wasFixed) {
      fixed.push(`Fixed: ${error.rule} - ${error.message}`);
    } else {
      remaining.push(error);
    }
  }

  return { config: repaired, fixed, remaining };
}

function extractTableName(path: string): string {
  const match = path.match(/tables\[([^\]]+)\]/);
  return match ? match[1] : '';
}

function extractColumnName(path: string): string {
  const match = path.match(/columns\[([^\]]+)\]/);
  return match ? match[1] : '';
}

function extractPageId(path: string): string {
  const match = path.match(/pages\[([^\]]+)\]/);
  return match ? match[1] : '';
}
