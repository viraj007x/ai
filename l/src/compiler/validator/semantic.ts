import { type AppConfig } from '../schemas/app-config.schema';
import { type ValidationError } from '../schemas/validation-report.schema';
import { generateId } from '@/lib/utils';

export function validateSemantic(config: AppConfig): ValidationError[] {
  const errors: ValidationError[] = [];

  // Rule 1: Every table should have a primary key
  for (const table of config.db.tables) {
    const hasPK = table.columns.some(c => c.primaryKey || c.name === 'id');
    if (!hasPK) {
      errors.push({
        id: generateId(),
        layer: 'db',
        severity: 'error',
        rule: 'table_has_primary_key',
        message: `Table "${table.name}" has no primary key column`,
        path: `db.tables[${table.name}]`,
        suggestion: 'Add an "id" column with primaryKey: true',
      });
    }
  }

  // Rule 2: Protected routes should have route guards
  if (config.auth.enabled) {
    for (const page of config.ui.pages) {
      if (!page.isPublic && page.requiredRole) {
        const hasGuard = config.auth.routeGuards.some(g => g.route === page.route);
        if (!hasGuard) {
          errors.push({
            id: generateId(),
            layer: 'auth',
            severity: 'info',
            rule: 'protected_route_has_guard',
            message: `Page "${page.name}" requires role "${page.requiredRole}" but has no explicit route guard`,
            path: `auth.routeGuards`,
            suggestion: `Add a route guard for "${page.route}"`,
          });
        }
      }
    }
  }

  // Rule 3: Entities with tables in UI should have CRUD endpoints
  for (const page of config.ui.pages) {
    for (const component of page.components) {
      if (component.type === 'table' && component.dataSource) {
        const entity = config.api.endpoints.find(
          e => e.path === component.dataSource!.endpoint
        )?.entity;
        if (entity) {
          const hasCreate = config.api.endpoints.some(e => e.entity === entity && e.action === 'create');
          const hasList = config.api.endpoints.some(e => e.entity === entity && e.action === 'list');
          const hasDelete = config.api.endpoints.some(e => e.entity === entity && e.action === 'delete');
          if (!hasCreate) {
            errors.push({
              id: generateId(),
              layer: 'api',
              severity: 'info',
              rule: 'crud_completeness',
              message: `Entity "${entity}" has a table view but no create endpoint`,
              path: `api.endpoints`,
              suggestion: `Add a POST endpoint for "${entity}"`,
            });
          }
          if (!hasList) {
            errors.push({
              id: generateId(),
              layer: 'api',
              severity: 'info',
              rule: 'crud_completeness',
              message: `Entity "${entity}" has a table view but no list endpoint`,
              path: `api.endpoints`,
              suggestion: `Add a GET list endpoint for "${entity}"`,
            });
          }
        }
      }
    }
  }

  // Rule 4: Non-public pages without requiredRole should have at least auth requirement
  if (config.auth.enabled) {
    for (const page of config.ui.pages) {
      if (!page.isPublic && !page.requiredRole && page.layout !== 'auth') {
        errors.push({
          id: generateId(),
          layer: 'ui',
          severity: 'info',
          rule: 'page_access_defined',
          message: `Page "${page.name}" is not public but has no requiredRole defined`,
          path: `ui.pages[${page.id}]`,
          suggestion: 'Set a requiredRole or mark as public',
        });
      }
    }
  }

  // Rule 5: Enum columns should have enumValues defined
  for (const table of config.db.tables) {
    for (const column of table.columns) {
      if (column.type === 'enum' && (!column.enumValues || column.enumValues.length === 0)) {
        errors.push({
          id: generateId(),
          layer: 'db',
          severity: 'warning',
          rule: 'enum_has_values',
          message: `Column "${column.name}" in table "${table.name}" is type enum but has no enumValues`,
          path: `db.tables[${table.name}].columns[${column.name}]`,
          suggestion: 'Add enumValues array with allowed values',
        });
      }
    }
  }

  return errors;
}
