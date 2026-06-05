import { type AppConfig } from '../schemas/app-config.schema';
import { type ValidationError } from '../schemas/validation-report.schema';
import { generateId } from '@/lib/utils';

export function validateCrossLayer(config: AppConfig): ValidationError[] {
  const errors: ValidationError[] = [];

  const tableNames = new Set(config.db.tables.map(t => t.name));
  const apiPaths = new Set(config.api.endpoints.map(e => `${e.method}:${e.path}`));
  const apiEntities = new Set(config.api.endpoints.map(e => e.entity));
  const authRoleNames = new Set(config.auth.roles.map(r => r.name));
  const pageRoutes = new Set(config.ui.pages.map(p => p.route));
  const endpointPaths = new Set(config.api.endpoints.map(e => e.path));

  // Rule 1: Every API endpoint entity should have a matching DB table
  for (const endpoint of config.api.endpoints) {
    const tableName = endpoint.entity.toLowerCase().replace(/([A-Z])/g, '_$1').replace(/^_/, '').toLowerCase();
    const hasTable = config.db.tables.some(t =>
      t.name === endpoint.entity ||
      t.name === tableName ||
      t.name === endpoint.entity.toLowerCase() ||
      t.name === endpoint.entity.toLowerCase() + 's' ||
      t.name === tableName + 's'
    );
    if (!hasTable) {
      errors.push({
        id: generateId(),
        layer: 'cross-layer',
        severity: 'warning',
        rule: 'api_entity_has_db_table',
        message: `API endpoint "${endpoint.path}" references entity "${endpoint.entity}" but no matching DB table found`,
        path: `api.endpoints[${endpoint.id}]`,
        suggestion: `Add a DB table for "${endpoint.entity}"`,
      });
    }
  }

  // Rule 2: UI dataSource endpoints must exist in API config
  for (const page of config.ui.pages) {
    for (const component of page.components) {
      if (component.dataSource) {
        const exists = config.api.endpoints.some(
          e => e.path === component.dataSource!.endpoint
        );
        if (!exists) {
          errors.push({
            id: generateId(),
            layer: 'cross-layer',
            severity: 'warning',
            rule: 'ui_datasource_matches_api',
            message: `UI component "${component.id}" on page "${page.name}" references endpoint "${component.dataSource.endpoint}" which doesn't exist in API config`,
            path: `ui.pages[${page.id}].components[${component.id}].dataSource`,
            suggestion: `Add endpoint "${component.dataSource.endpoint}" to API config or fix the reference`,
          });
        }
      }
    }
  }

  // Rule 3: Auth roles referenced in UI/API must be defined
  for (const page of config.ui.pages) {
    if (page.requiredRole && !authRoleNames.has(page.requiredRole) && config.auth.enabled) {
      errors.push({
        id: generateId(),
        layer: 'cross-layer',
        severity: 'warning',
        rule: 'ui_roles_match_auth',
        message: `Page "${page.name}" requires role "${page.requiredRole}" which is not defined in auth config`,
        path: `ui.pages[${page.id}].requiredRole`,
        suggestion: `Add role "${page.requiredRole}" to auth config or remove the requirement`,
      });
    }
  }

  for (const endpoint of config.api.endpoints) {
    if (endpoint.requiredRole && !authRoleNames.has(endpoint.requiredRole) && config.auth.enabled) {
      errors.push({
        id: generateId(),
        layer: 'cross-layer',
        severity: 'warning',
        rule: 'api_roles_match_auth',
        message: `API endpoint "${endpoint.path}" requires role "${endpoint.requiredRole}" which is not defined`,
        path: `api.endpoints[${endpoint.id}].requiredRole`,
        suggestion: `Add role "${endpoint.requiredRole}" to auth config`,
      });
    }
  }

  // Rule 4: DB foreign key references must point to existing tables
  for (const table of config.db.tables) {
    for (const column of table.columns) {
      if (column.reference) {
        if (!tableNames.has(column.reference.table)) {
          errors.push({
            id: generateId(),
            layer: 'cross-layer',
            severity: 'error',
            rule: 'db_references_valid',
            message: `Table "${table.name}" column "${column.name}" references table "${column.reference.table}" which doesn't exist`,
            path: `db.tables[${table.name}].columns[${column.name}].reference`,
            suggestion: `Create table "${column.reference.table}" or remove the reference`,
          });
        }
      }
    }
  }

  // Rule 5: Navigation routes must match page routes
  for (const navItem of config.ui.navigation.items) {
    if (!pageRoutes.has(navItem.route)) {
      errors.push({
        id: generateId(),
        layer: 'cross-layer',
        severity: 'warning',
        rule: 'nav_routes_match_pages',
        message: `Navigation item "${navItem.label}" links to route "${navItem.route}" which has no matching page`,
        path: `ui.navigation.items`,
        suggestion: `Create a page for route "${navItem.route}" or update the nav item`,
      });
    }
  }

  // Rule 6: Auth route guards must reference valid roles and routes
  for (const guard of config.auth.routeGuards) {
    for (const role of guard.allowedRoles) {
      if (!authRoleNames.has(role)) {
        errors.push({
          id: generateId(),
          layer: 'cross-layer',
          severity: 'warning',
          rule: 'route_guard_roles_valid',
          message: `Route guard for "${guard.route}" references role "${role}" which is not defined`,
          path: `auth.routeGuards`,
          suggestion: `Add role "${role}" or remove from guard`,
        });
      }
    }
  }

  return errors;
}
