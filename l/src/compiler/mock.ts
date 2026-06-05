import { type CompilationResult } from './index';
import { type AppConfig } from './schemas/app-config.schema';
import { generateId } from '@/lib/utils';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function buildMockConfig(prompt: string): AppConfig {
  const appName = prompt.toLowerCase().includes('crm')
    ? 'ContactFlow CRM'
    : prompt.toLowerCase().includes('e-commerce') || prompt.toLowerCase().includes('commerce')
      ? 'ShopForge'
      : 'AppForge Demo';

  return {
    metadata: {
      appName,
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      compilationId: generateId(),
    },
    ui: {
      theme: {
        primaryColor: '#6366f1',
        secondaryColor: '#8b5cf6',
        accentColor: '#06b6d4',
        mode: 'dark',
      },
      navigation: {
        type: 'sidebar',
        items: [
          { label: 'Dashboard', route: '/dashboard', icon: '📊' },
          { label: 'Contacts', route: '/contacts', icon: '👥', requiredRole: 'user' },
          { label: 'Deals', route: '/deals', icon: '💼', requiredRole: 'user' },
          { label: 'Settings', route: '/settings', icon: '⚙️', requiredRole: 'admin' },
        ],
      },
      pages: [
        {
          id: 'page-login',
          name: 'Login',
          route: '/login',
          layout: 'auth',
          isPublic: true,
          components: [
            {
              id: 'comp-login-form',
              type: 'form',
              props: {
                title: 'Sign In',
                fields: [
                  { name: 'email', label: 'Email', type: 'email' },
                  { name: 'password', label: 'Password', type: 'password' },
                ],
              },
              actions: [{ label: 'Login', type: 'submit', target: '/dashboard' }],
            },
          ],
        },
        {
          id: 'page-dashboard',
          name: 'Dashboard',
          route: '/dashboard',
          layout: 'dashboard',
          isPublic: false,
          requiredRole: 'user',
          components: [
            {
              id: 'comp-stats',
              type: 'stats-grid',
              props: {
                stats: [
                  { label: 'Total Contacts', value: '128' },
                  { label: 'Open Deals', value: '24' },
                  { label: 'Revenue', value: '$42k' },
                  { label: 'Win Rate', value: '68%' },
                ],
              },
            },
            {
              id: 'comp-chart',
              type: 'chart',
              props: { title: 'Deals by Stage', chartType: 'bar' },
              dataSource: { endpoint: '/api/deals', method: 'GET' },
            },
          ],
        },
        {
          id: 'page-contacts',
          name: 'Contacts',
          route: '/contacts',
          layout: 'list',
          isPublic: false,
          requiredRole: 'user',
          components: [
            {
              id: 'comp-contacts-table',
              type: 'table',
              props: {
                title: 'Contacts',
                columns: [
                  { key: 'name', label: 'Name' },
                  { key: 'email', label: 'Email' },
                  { key: 'company', label: 'Company' },
                  { key: 'status', label: 'Status' },
                ],
              },
              dataSource: { endpoint: '/api/contacts', method: 'GET' },
              actions: [{ label: 'Add Contact', type: 'navigate', target: '/contacts/new' }],
            },
          ],
        },
        {
          id: 'page-deals',
          name: 'Deals',
          route: '/deals',
          layout: 'list',
          isPublic: false,
          requiredRole: 'user',
          components: [
            {
              id: 'comp-deals-table',
              type: 'table',
              props: {
                title: 'Deals Pipeline',
                columns: [
                  { key: 'title', label: 'Deal' },
                  { key: 'value', label: 'Value' },
                  { key: 'stage', label: 'Stage' },
                ],
              },
              dataSource: { endpoint: '/api/deals', method: 'GET' },
            },
          ],
        },
      ],
    },
    api: {
      endpoints: [
        {
          id: 'ep-contacts-list',
          path: '/api/contacts',
          method: 'GET',
          entity: 'Contact',
          action: 'list',
          requiresAuth: true,
          responseSchema: { type: 'array', entity: 'Contact' },
          description: 'List all contacts',
        },
        {
          id: 'ep-contacts-create',
          path: '/api/contacts',
          method: 'POST',
          entity: 'Contact',
          action: 'create',
          requiresAuth: true,
          responseSchema: { type: 'object', entity: 'Contact' },
          description: 'Create a contact',
        },
        {
          id: 'ep-deals-list',
          path: '/api/deals',
          method: 'GET',
          entity: 'Deal',
          action: 'list',
          requiresAuth: true,
          responseSchema: { type: 'array', entity: 'Deal' },
          description: 'List all deals',
        },
      ],
    },
    db: {
      tables: [
        {
          name: 'contacts',
          columns: [
            { name: 'id', type: 'string', required: true, unique: true, primaryKey: true },
            { name: 'name', type: 'string', required: true },
            { name: 'email', type: 'email', required: true, unique: true },
            { name: 'company', type: 'string', required: false },
            { name: 'status', type: 'enum', required: true, enumValues: ['lead', 'active', 'inactive'] },
            { name: 'created_at', type: 'date', required: true },
            { name: 'updated_at', type: 'date', required: true },
          ],
          seedData: [
            { id: '1', name: 'Jane Cooper', email: 'jane@acme.com', company: 'Acme Inc', status: 'active' },
            { id: '2', name: 'John Smith', email: 'john@globex.com', company: 'Globex', status: 'lead' },
          ],
        },
        {
          name: 'deals',
          columns: [
            { name: 'id', type: 'string', required: true, unique: true, primaryKey: true },
            { name: 'title', type: 'string', required: true },
            { name: 'value', type: 'currency', required: true },
            { name: 'stage', type: 'enum', required: true, enumValues: ['prospect', 'negotiation', 'closed'] },
            { name: 'contact_id', type: 'string', required: true, reference: { table: 'contacts', column: 'id', onDelete: 'restrict' } },
            { name: 'created_at', type: 'date', required: true },
            { name: 'updated_at', type: 'date', required: true },
          ],
          seedData: [
            { id: '1', title: 'Acme Enterprise', value: 12000, stage: 'negotiation', contact_id: '1' },
            { id: '2', title: 'Globex Starter', value: 4500, stage: 'prospect', contact_id: '2' },
          ],
        },
      ],
    },
    auth: {
      enabled: true,
      strategy: 'role-based',
      roles: [
        {
          name: 'admin',
          displayName: 'Administrator',
          permissions: [{ resource: 'contacts', actions: ['create', 'read', 'update', 'delete', 'manage'] }],
        },
        {
          name: 'user',
          displayName: 'Sales User',
          isDefault: true,
          permissions: [{ resource: 'contacts', actions: ['create', 'read', 'update'] }],
        },
      ],
      routeGuards: [
        { route: '/dashboard', allowedRoles: ['admin', 'user'], redirectTo: '/login' },
        { route: '/contacts', allowedRoles: ['admin', 'user'], redirectTo: '/login' },
        { route: '/deals', allowedRoles: ['admin', 'user'], redirectTo: '/login' },
        { route: '/settings', allowedRoles: ['admin'], redirectTo: '/login' },
      ],
    },
  };
}

export async function mockCompile(prompt: string): Promise<CompilationResult> {
  const startTime = Date.now();
  const stages = [
    { name: 'Intent Extraction', status: 'pending' as const },
    { name: 'System Design', status: 'pending' as const },
    { name: 'Schema Generation', status: 'pending' as const },
    { name: 'Validation', status: 'pending' as const },
    { name: 'Repair', status: 'pending' as const },
    { name: 'Complete', status: 'pending' as const },
  ];

  for (let i = 0; i < 5; i++) {
    stages[i] = { ...stages[i], status: 'running' };
    await sleep(400);
    stages[i] = {
      ...stages[i],
      status: i === 4 ? 'skipped' : 'success',
      duration: 400,
      details: i === 0 ? 'Demo: 4 features, 2 entities, 2 roles'
        : i === 1 ? 'Demo: 2 entities, 4 pages, 3 endpoints'
        : i === 2 ? 'Demo: 4 pages, 3 endpoints, 2 tables'
        : i === 3 ? 'Score: 95/100 | 0 errors, 0 warnings'
        : 'No repair needed (demo mode)',
    };
  }

  const config = buildMockConfig(prompt);
  const totalDuration = Date.now() - startTime;

  stages[5] = {
    ...stages[5],
    status: 'success',
    duration: totalDuration,
    details: `Demo completed in ${(totalDuration / 1000).toFixed(1)}s (no API calls)`,
  };

  return {
    success: true,
    config,
    metrics: {
      totalDuration,
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      totalCost: 0,
      validationScore: 95,
      repairAttempts: 0,
      stageTimings: {},
    },
    stages,
    validationReport: { errors: [], warnings: [], score: 95 },
    repairLog: ['Demo mode — skipped LLM pipeline'],
  };
}
