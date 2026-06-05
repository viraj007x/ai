'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { AppConfig } from '@/compiler/schemas/app-config.schema';

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */
interface DataLayerContextType {
  create: (table: string, record: Record<string, unknown>) => Promise<Record<string, unknown>>;
  read: (table: string, id: string) => Promise<Record<string, unknown> | null>;
  list: (table: string, opts?: ListOptions) => Promise<{ data: Record<string, unknown>[]; total: number }>;
  update: (table: string, id: string, updates: Record<string, unknown>) => Promise<Record<string, unknown>>;
  remove: (table: string, id: string) => Promise<void>;
  count: (table: string) => Promise<number>;
}

interface ListOptions {
  page?: number;
  limit?: number;
  filter?: Record<string, unknown>;
  sort?: { field: string; order: 'asc' | 'desc' };
}

interface AuthContextType {
  isAuthenticated: boolean;
  currentUser: { username: string; role: string } | null;
  login: (username: string, password: string, role: string) => void;
  logout: () => void;
  hasPermission: (resource: string, action: string) => boolean;
  canAccessRoute: (route: string) => boolean;
  roles: { name: string; displayName: string }[];
  switchRole: (role: string) => void;
}

interface RuntimeContextType {
  data: DataLayerContextType;
  auth: AuthContextType;
  config: AppConfig;
  navigate: (route: string) => void;
  currentRoute: string;
  showModal: (content: React.ReactNode) => void;
  closeModal: () => void;
}

const RuntimeContext = createContext<RuntimeContextType | null>(null);
export const useRuntime = () => {
  const ctx = useContext(RuntimeContext);
  if (!ctx) throw new Error('useRuntime must be used within RuntimeProvider');
  return ctx;
};

/* ─────────────────────────────────────────────
   In-Memory Data Store (simulating IndexedDB)
   ───────────────────────────────────────────── */
function createDataLayer(config: AppConfig): DataLayerContextType {
  const store: Record<string, Record<string, unknown>[]> = {};

  // Initialize tables with seed data
  for (const table of config.db.tables) {
    store[table.name] = [];
    if (table.seedData) {
      for (const seed of table.seedData) {
        store[table.name].push({
          id: seed.id || crypto.randomUUID?.() || Math.random().toString(36).slice(2),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...seed,
        });
      }
    }
  }

  return {
    async create(table, record) {
      if (!store[table]) store[table] = [];
      const newRecord = {
        id: crypto.randomUUID?.() || Math.random().toString(36).slice(2),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...record,
      };
      store[table].push(newRecord);
      return newRecord;
    },
    async read(table, id) {
      return store[table]?.find(r => r.id === id) || null;
    },
    async list(table, opts) {
      let data = [...(store[table] || [])];
      if (opts?.filter) {
        data = data.filter(r =>
          Object.entries(opts.filter!).every(([k, v]) => {
            if (v === '' || v === undefined) return true;
            return String(r[k]).toLowerCase().includes(String(v).toLowerCase());
          })
        );
      }
      if (opts?.sort) {
        data.sort((a, b) => {
          const av = String(a[opts.sort!.field] ?? '');
          const bv = String(b[opts.sort!.field] ?? '');
          return opts.sort!.order === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      const total = data.length;
      const page = opts?.page ?? 1;
      const limit = opts?.limit ?? 10;
      data = data.slice((page - 1) * limit, page * limit);
      return { data, total };
    },
    async update(table, id, updates) {
      const idx = store[table]?.findIndex(r => r.id === id) ?? -1;
      if (idx === -1) throw new Error(`Record ${id} not found in ${table}`);
      store[table][idx] = { ...store[table][idx], ...updates, updated_at: new Date().toISOString() };
      return store[table][idx];
    },
    async remove(table, id) {
      if (!store[table]) return;
      store[table] = store[table].filter(r => r.id !== id);
    },
    async count(table) {
      return store[table]?.length ?? 0;
    },
  };
}

/* ─────────────────────────────────────────────
   Auth Engine
   ───────────────────────────────────────────── */
function createAuthEngine(config: AppConfig) {
  const getInitialState = () => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = sessionStorage.getItem('appforge_auth');
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  };

  return { getInitialState };
}

/* ─────────────────────────────────────────────
   Styles
   ───────────────────────────────────────────── */
const colors = {
  bg: '#0f172a', bgCard: '#1e293b', bgInput: '#334155',
  text: '#e2e8f0', textMuted: '#94a3b8', textDim: '#64748b',
  primary: '#6366f1', primaryHover: '#818cf8',
  success: '#10b981', danger: '#ef4444', warning: '#f59e0b',
  border: '#334155', borderLight: '#475569',
};

/* ─────────────────────────────────────────────
   Runtime Components
   ───────────────────────────────────────────── */

function RuntimeNavbar({ onNavigate, currentRoute }: { onNavigate: (r: string) => void; currentRoute: string }) {
  const { config, auth } = useRuntime();

  return (
    <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', height: 56, background: colors.bgCard, borderBottom: `1px solid ${colors.border}`, position: 'sticky', top: 0, zIndex: 100 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <span style={{ fontWeight: 700, fontSize: 18, color: colors.primary }}>{config.metadata.appName}</span>
        {config.ui.navigation.type !== 'sidebar' && config.ui.navigation.items.map(item => (
          <button key={item.route} onClick={() => onNavigate(item.route)} style={{ background: 'none', border: 'none', color: currentRoute === item.route ? colors.primary : colors.textMuted, cursor: 'pointer', fontSize: 14, padding: '8px 12px', borderRadius: 6, fontWeight: currentRoute === item.route ? 600 : 400 }}>
            {item.icon && <span style={{ marginRight: 6 }}>{item.icon}</span>}{item.label}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {auth.isAuthenticated ? (
          <>
            <span style={{ fontSize: 13, color: colors.textMuted }}>
              {auth.currentUser?.username} ({auth.currentUser?.role})
            </span>
            <select onChange={e => auth.switchRole(e.target.value)} value={auth.currentUser?.role} style={{ background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 6, padding: '4px 8px', fontSize: 12 }}>
              {auth.roles.map(r => <option key={r.name} value={r.name}>{r.displayName}</option>)}
            </select>
            <button onClick={auth.logout} style={{ background: colors.danger, color: '#fff', border: 'none', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13 }}>Logout</button>
          </>
        ) : (
          <button onClick={() => onNavigate('/login')} style={{ background: colors.primary, color: '#fff', border: 'none', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13 }}>Login</button>
        )}
      </div>
    </nav>
  );
}

function RuntimeSidebar({ onNavigate, currentRoute }: { onNavigate: (r: string) => void; currentRoute: string }) {
  const { config, auth } = useRuntime();
  const items = config.ui.navigation.items.filter(item => {
    if (item.requiredRole && auth.isAuthenticated) return auth.hasPermission(item.requiredRole, 'read');
    return true;
  });

  return (
    <aside style={{ width: 240, background: colors.bgCard, borderRight: `1px solid ${colors.border}`, padding: '16px 0', minHeight: 'calc(100vh - 56px)', flexShrink: 0 }}>
      {items.map(item => (
        <button key={item.route} onClick={() => onNavigate(item.route)} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 20px', background: currentRoute === item.route ? 'rgba(99,102,241,0.15)' : 'none', color: currentRoute === item.route ? colors.primary : colors.textMuted, border: 'none', cursor: 'pointer', fontSize: 14, textAlign: 'left', borderLeft: currentRoute === item.route ? `3px solid ${colors.primary}` : '3px solid transparent', transition: 'all 0.15s' }}>
          {item.icon && <span>{item.icon}</span>}
          <span>{item.label}</span>
        </button>
      ))}
    </aside>
  );
}

function RuntimeTable({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  const { data, config } = useRuntime();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const columns: string[] = component.props?.columns?.map?.((c: unknown) => typeof c === 'string' ? c : (c as Record<string,string>)?.name || (c as Record<string,string>)?.key || '') || [];
  const entityEndpoint = component.dataSource?.endpoint || '';
  const entity = config.api.endpoints.find(e => e.path === entityEndpoint)?.entity || '';
  const tableName = config.db.tables.find(t => t.name.toLowerCase() === entity.toLowerCase() || t.name === entity.toLowerCase().replace(/([A-Z])/g, '_$1').toLowerCase())?.name || config.db.tables[0]?.name || '';

  const fetchData = useCallback(async () => {
    if (!tableName) return;
    const filter: Record<string, unknown> = {};
    if (search && columns.length > 0) { filter[columns.find(c => c !== 'id' && c !== 'created_at') || columns[0]] = search; }
    const result = await data.list(tableName, { page, limit: 10, filter, sort: sortField ? { field: sortField, order: sortOrder } : undefined });
    setRows(result.data);
    setTotal(result.total);
  }, [tableName, page, search, sortField, sortOrder, data, columns]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const displayCols = columns.length > 0 ? columns.filter(c => c !== 'created_at' && c !== 'updated_at') : Object.keys(rows[0] || {}).filter(k => k !== 'created_at' && k !== 'updated_at');

  return (
    <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
      <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${colors.border}` }}>
        <h3 style={{ margin: 0, fontSize: 16, color: colors.text }}>{component.props?.title || 'Data'}</h3>
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search..." style={{ background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 6, padding: '6px 12px', fontSize: 13, width: 200 }} />
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>{displayCols.map(col => (
              <th key={col} onClick={() => { setSortField(col); setSortOrder(o => o === 'asc' ? 'desc' : 'asc'); }} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, color: colors.textDim, textTransform: 'uppercase', letterSpacing: 0.5, cursor: 'pointer', borderBottom: `1px solid ${colors.border}`, whiteSpace: 'nowrap', userSelect: 'none' }}>
                {col.replace(/_/g, ' ')} {sortField === col ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={displayCols.length} style={{ padding: 40, textAlign: 'center', color: colors.textDim }}>No data yet</td></tr>
            ) : rows.map((row, i) => (
              <tr key={String(row.id || i)} style={{ borderBottom: `1px solid ${colors.border}` }}>
                {displayCols.map(col => (
                  <td key={col} style={{ padding: '10px 16px', fontSize: 14, color: colors.text, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {row[col] != null ? String(row[col]) : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 10 && (
        <div style={{ padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${colors.border}` }}>
          <span style={{ fontSize: 13, color: colors.textDim }}>Showing {(page - 1) * 10 + 1}-{Math.min(page * 10, total)} of {total}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} style={{ background: colors.bgInput, color: colors.text, border: 'none', borderRadius: 4, padding: '4px 10px', cursor: 'pointer', fontSize: 13, opacity: page === 1 ? 0.4 : 1 }}>← Prev</button>
            <button onClick={() => setPage(p => p + 1)} disabled={page * 10 >= total} style={{ background: colors.bgInput, color: colors.text, border: 'none', borderRadius: 4, padding: '4px 10px', cursor: 'pointer', fontSize: 13, opacity: page * 10 >= total ? 0.4 : 1 }}>Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}

function RuntimeForm({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  const { data, config, navigate } = useRuntime();
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  const fields: Array<{ name: string; type: string; required?: boolean; enumValues?: string[] }> = component.props?.fields || [];
  const entityEndpoint = component.dataSource?.endpoint || '';
  const entity = config.api.endpoints.find(e => e.path === entityEndpoint)?.entity || '';
  const tableName = config.db.tables.find(t => t.name.toLowerCase() === entity.toLowerCase() || t.name === entity.toLowerCase() + 's')?.name || config.db.tables[0]?.name || '';

  // If no fields defined, try to get from DB schema
  const resolvedFields = fields.length > 0 ? fields : (
    config.db.tables.find(t => t.name === tableName)?.columns
      .filter(c => !['id', 'created_at', 'updated_at'].includes(c.name))
      .map(c => ({ name: c.name, type: c.type, required: c.required, enumValues: c.enumValues })) || []
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('saving');
    try {
      await data.create(tableName, formData);
      setStatus('success');
      setFormData({});
      setTimeout(() => setStatus('idle'), 2000);
    } catch { setStatus('error'); }
  };

  const getInputType = (type: string) => {
    switch (type) {
      case 'email': return 'email';
      case 'number': case 'currency': return 'number';
      case 'date': return 'date';
      case 'url': return 'url';
      case 'boolean': return 'checkbox';
      default: return 'text';
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, padding: 24 }}>
      <h3 style={{ margin: '0 0 20px', fontSize: 16, color: colors.text }}>{component.props?.title || 'Form'}</h3>
      {resolvedFields.map(field => (
        <div key={field.name} style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 13, color: colors.textMuted, marginBottom: 6, textTransform: 'capitalize' }}>
            {field.name.replace(/_/g, ' ')} {field.required && <span style={{ color: colors.danger }}>*</span>}
          </label>
          {field.type === 'enum' && field.enumValues ? (
            <select value={String(formData[field.name] || '')} onChange={e => setFormData(d => ({ ...d, [field.name]: e.target.value }))} style={{ width: '100%', padding: '8px 12px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 6, fontSize: 14 }}>
              <option value="">Select...</option>
              {field.enumValues.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          ) : field.type === 'text' ? (
            <textarea value={String(formData[field.name] || '')} onChange={e => setFormData(d => ({ ...d, [field.name]: e.target.value }))} rows={3} style={{ width: '100%', padding: '8px 12px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 6, fontSize: 14, resize: 'vertical', boxSizing: 'border-box' }} />
          ) : field.type === 'boolean' ? (
            <input type="checkbox" checked={!!formData[field.name]} onChange={e => setFormData(d => ({ ...d, [field.name]: e.target.checked }))} style={{ width: 18, height: 18 }} />
          ) : (
            <input type={getInputType(field.type)} value={String(formData[field.name] || '')} onChange={e => setFormData(d => ({ ...d, [field.name]: e.target.value }))} required={field.required} style={{ width: '100%', padding: '8px 12px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 6, fontSize: 14, boxSizing: 'border-box' }} />
          )}
        </div>
      ))}
      <button type="submit" disabled={status === 'saving'} style={{ background: colors.primary, color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', cursor: 'pointer', fontSize: 14, fontWeight: 600, opacity: status === 'saving' ? 0.7 : 1 }}>
        {status === 'saving' ? 'Saving...' : status === 'success' ? '✓ Saved!' : 'Save'}
      </button>
      {status === 'error' && <p style={{ color: colors.danger, fontSize: 13, marginTop: 8 }}>Failed to save</p>}
    </form>
  );
}

function RuntimeStatsGrid({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  const { data, config } = useRuntime();
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    (async () => {
      const c: Record<string, number> = {};
      for (const table of config.db.tables) {
        c[table.name] = await data.count(table.name);
      }
      setCounts(c);
    })();
  }, [config, data]);

  const stats: Array<{ label: string; entity?: string; icon?: string }> = component.props?.stats || config.db.tables.map(t => ({ label: t.name.replace(/_/g, ' '), entity: t.name, icon: '📊' }));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
      {stats.map((stat, i) => (
        <div key={i} style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, padding: '20px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 32 }}>{stat.icon || '📊'}</span>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, color: colors.text }}>{counts[stat.entity || ''] ?? 0}</div>
            <div style={{ fontSize: 13, color: colors.textMuted, textTransform: 'capitalize' }}>{stat.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function RuntimeChart({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { data, config } = useRuntime();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    (async () => {
      // Get data
      const chartColors = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
      const chartType = component.props?.chartType || 'bar';

      // Gather counts per table as demo data
      const labels: string[] = [];
      const values: number[] = [];
      for (const table of config.db.tables.slice(0, 6)) {
        labels.push(table.name.replace(/_/g, ' '));
        values.push(await data.count(table.name));
      }

      const w = canvas.width = canvas.offsetWidth * 2;
      const h = canvas.height = 300 * 2;
      ctx.scale(2, 2);
      const cw = w / 2;
      const ch = h / 2;
      ctx.clearRect(0, 0, cw, ch);

      if (chartType === 'pie') {
        const total = values.reduce((a, b) => a + b, 0) || 1;
        let startAngle = -Math.PI / 2;
        const cx = cw / 2;
        const cy = ch / 2;
        const radius = Math.min(cx, cy) - 40;
        values.forEach((v, i) => {
          const sliceAngle = (v / total) * 2 * Math.PI;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
          ctx.fillStyle = chartColors[i % chartColors.length];
          ctx.fill();
          startAngle += sliceAngle;
        });
        // Legend
        labels.forEach((l, i) => {
          ctx.fillStyle = chartColors[i % chartColors.length];
          ctx.fillRect(cw - 120, 20 + i * 22, 12, 12);
          ctx.fillStyle = colors.textMuted;
          ctx.font = '11px Inter, sans-serif';
          ctx.fillText(l, cw - 102, 31 + i * 22);
        });
      } else {
        // Bar / Line chart
        const padding = { top: 20, right: 20, bottom: 40, left: 50 };
        const chartW = cw - padding.left - padding.right;
        const chartH = ch - padding.top - padding.bottom;
        const maxVal = Math.max(...values, 1);
        const barWidth = chartW / values.length * 0.6;
        const gap = chartW / values.length * 0.4;

        // Grid lines
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 4; i++) {
          const y = padding.top + (chartH / 4) * i;
          ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(cw - padding.right, y); ctx.stroke();
          ctx.fillStyle = colors.textDim;
          ctx.font = '10px Inter, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(String(Math.round(maxVal - (maxVal / 4) * i)), padding.left - 8, y + 4);
        }

        if (chartType === 'line') {
          ctx.beginPath();
          ctx.strokeStyle = chartColors[0];
          ctx.lineWidth = 2;
          values.forEach((v, i) => {
            const x = padding.left + (chartW / values.length) * i + (chartW / values.length) / 2;
            const y = padding.top + chartH - (v / maxVal) * chartH;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.stroke();
          values.forEach((v, i) => {
            const x = padding.left + (chartW / values.length) * i + (chartW / values.length) / 2;
            const y = padding.top + chartH - (v / maxVal) * chartH;
            ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = chartColors[0]; ctx.fill();
          });
        } else {
          values.forEach((v, i) => {
            const x = padding.left + (chartW / values.length) * i + gap / 2;
            const barH = (v / maxVal) * chartH;
            const y = padding.top + chartH - barH;
            ctx.fillStyle = chartColors[i % chartColors.length];
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barH, [4, 4, 0, 0]);
            ctx.fill();
          });
        }

        // X labels
        ctx.fillStyle = colors.textMuted;
        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'center';
        labels.forEach((l, i) => {
          const x = padding.left + (chartW / values.length) * i + (chartW / values.length) / 2;
          ctx.fillText(l, x, ch - 10);
        });
      }
    })();
  }, [component, config, data]);

  return (
    <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, padding: 20 }}>
      <h3 style={{ margin: '0 0 16px', fontSize: 16, color: colors.text }}>{component.props?.title || 'Chart'}</h3>
      <canvas ref={canvasRef} style={{ width: '100%', height: 300 }} />
    </div>
  );
}

function RuntimeHero({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  const { navigate } = useRuntime();
  return (
    <div style={{ background: `linear-gradient(135deg, ${colors.primary}, #8b5cf6)`, borderRadius: 16, padding: '60px 40px', textAlign: 'center' }}>
      <h1 style={{ fontSize: 36, fontWeight: 800, color: '#fff', margin: '0 0 12px' }}>{component.props?.title || 'Welcome'}</h1>
      <p style={{ fontSize: 18, color: 'rgba(255,255,255,0.8)', margin: '0 0 28px', maxWidth: 600, marginLeft: 'auto', marginRight: 'auto' }}>{component.props?.subtitle || ''}</p>
      {component.actions?.map((action, i) => (
        <button key={i} onClick={() => { if (action.type === 'navigate') navigate(action.target); }} style={{ background: '#fff', color: colors.primary, border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 16, fontWeight: 600, cursor: 'pointer', margin: '0 8px' }}>{action.label}</button>
      ))}
    </div>
  );
}

function RuntimeCard({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  return (
    <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, padding: 20 }}>
      {component.props?.title && <h3 style={{ margin: '0 0 8px', fontSize: 16, color: colors.text }}>{component.props.title}</h3>}
      {component.props?.description && <p style={{ margin: 0, fontSize: 14, color: colors.textMuted }}>{component.props.description}</p>}
      {component.props?.content && <div style={{ marginTop: 12, fontSize: 14, color: colors.text }}>{String(component.props.content)}</div>}
    </div>
  );
}

function RuntimeText({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  return (
    <div style={{ padding: '8px 0' }}>
      {component.props?.heading && <h2 style={{ color: colors.text, fontSize: 22, margin: '0 0 8px' }}>{component.props.heading}</h2>}
      <p style={{ color: colors.textMuted, fontSize: 14, lineHeight: 1.6, margin: 0 }}>{component.props?.content || component.props?.text || ''}</p>
    </div>
  );
}

function RuntimeLoginPage({ onLogin }: { onLogin: () => void }) {
  const { auth, config } = useRuntime();
  const [username, setUsername] = useState('admin');
  const [selectedRole, setSelectedRole] = useState(auth.roles[0]?.name || 'admin');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    auth.login(username, 'demo', selectedRole);
    onLogin();
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: colors.bg }}>
      <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 16, border: `1px solid ${colors.border}`, padding: 40, width: 360 }}>
        <h2 style={{ textAlign: 'center', color: colors.text, margin: '0 0 8px', fontSize: 24 }}>Welcome Back</h2>
        <p style={{ textAlign: 'center', color: colors.textMuted, margin: '0 0 28px', fontSize: 14 }}>Sign in to {config.metadata.appName}</p>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 13, color: colors.textMuted, marginBottom: 6 }}>Username</label>
          <input value={username} onChange={e => setUsername(e.target.value)} style={{ width: '100%', padding: '10px 14px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 8, fontSize: 14, boxSizing: 'border-box' }} />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 13, color: colors.textMuted, marginBottom: 6 }}>Password</label>
          <input type="password" defaultValue="demo" style={{ width: '100%', padding: '10px 14px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 8, fontSize: 14, boxSizing: 'border-box' }} />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', fontSize: 13, color: colors.textMuted, marginBottom: 6 }}>Role (demo)</label>
          <select value={selectedRole} onChange={e => setSelectedRole(e.target.value)} style={{ width: '100%', padding: '10px 14px', background: colors.bgInput, color: colors.text, border: `1px solid ${colors.border}`, borderRadius: 8, fontSize: 14 }}>
            {auth.roles.map(r => <option key={r.name} value={r.name}>{r.displayName}</option>)}
          </select>
        </div>
        <button type="submit" style={{ width: '100%', padding: '12px', background: `linear-gradient(135deg, ${colors.primary}, #8b5cf6)`, color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>Sign In</button>
      </form>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Component Dispatcher
   ───────────────────────────────────────────── */
function RuntimeComponent({ component }: { component: AppConfig['ui']['pages'][0]['components'][0] }) {
  switch (component.type) {
    case 'table': return <RuntimeTable component={component} />;
    case 'form': return <RuntimeForm component={component} />;
    case 'stats-grid': return <RuntimeStatsGrid component={component} />;
    case 'chart': return <RuntimeChart component={component} />;
    case 'hero': return <RuntimeHero component={component} />;
    case 'card': return <RuntimeCard component={component} />;
    case 'text': return <RuntimeText component={component} />;
    case 'navbar': case 'sidebar': return null; // handled by layout
    default: return (
      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, padding: 20, color: colors.textDim, fontSize: 13 }}>
        Component: {component.type} ({component.id})
      </div>
    );
  }
}

/* ─────────────────────────────────────────────
   Main App Renderer
   ───────────────────────────────────────────── */
export default function AppRenderer({ config }: { config: AppConfig }) {
  const [currentRoute, setCurrentRoute] = useState('/');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ username: string; role: string } | null>(null);
  const [modalContent, setModalContent] = useState<React.ReactNode>(null);

  const dataLayer = useRef(createDataLayer(config));

  const authRoles = config.auth.roles.map(r => ({ name: r.name, displayName: r.displayName }));

  useEffect(() => {
    // Initialize with first non-auth, non-login page or dashboard
    const firstPage = config.ui.pages.find(p => p.layout === 'dashboard') || config.ui.pages.find(p => p.isPublic && p.layout !== 'auth') || config.ui.pages[0];
    if (firstPage) {
      setCurrentRoute(firstPage.route);
    }
    // Check session storage
    try {
      const stored = sessionStorage.getItem('appforge_auth');
      if (stored) {
        const parsed = JSON.parse(stored);
        setIsAuthenticated(true);
        setCurrentUser(parsed);
      }
    } catch {}
  }, [config]);

  const navigate = useCallback((route: string) => {
    setCurrentRoute(route);
  }, []);

  const login = useCallback((username: string, _password: string, role: string) => {
    const user = { username, role };
    setIsAuthenticated(true);
    setCurrentUser(user);
    try { sessionStorage.setItem('appforge_auth', JSON.stringify(user)); } catch {}
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    try { sessionStorage.removeItem('appforge_auth'); } catch {}
    const loginPage = config.ui.pages.find(p => p.layout === 'auth');
    if (loginPage) setCurrentRoute(loginPage.route);
  }, [config]);

  const hasPermission = useCallback((resource: string, action: string) => {
    if (!currentUser || !config.auth.enabled) return true;
    const role = config.auth.roles.find(r => r.name === currentUser.role);
    if (!role) return false;
    return role.permissions.some(p => (p.resource === resource || p.resource === '*') && (p.actions.includes(action as 'read') || p.actions.includes('manage')));
  }, [currentUser, config]);

  const canAccessRoute = useCallback((route: string) => {
    if (!config.auth.enabled) return true;
    const guard = config.auth.routeGuards.find(g => g.route === route);
    if (!guard) return true;
    if (!currentUser) return false;
    return guard.allowedRoles.includes(currentUser.role);
  }, [currentUser, config]);

  const switchRole = useCallback((role: string) => {
    if (currentUser) {
      const user = { ...currentUser, role };
      setCurrentUser(user);
      try { sessionStorage.setItem('appforge_auth', JSON.stringify(user)); } catch {}
    }
  }, [currentUser]);

  const authCtx: AuthContextType = {
    isAuthenticated, currentUser, login, logout, hasPermission, canAccessRoute,
    roles: authRoles.length > 0 ? authRoles : [{ name: 'admin', displayName: 'Admin' }, { name: 'user', displayName: 'User' }],
    switchRole,
  };

  const runtimeCtx: RuntimeContextType = {
    data: dataLayer.current,
    auth: authCtx,
    config,
    navigate,
    currentRoute,
    showModal: (content) => setModalContent(content),
    closeModal: () => setModalContent(null),
  };

  // Find current page
  let currentPage = config.ui.pages.find(p => p.route === currentRoute);

  // Auth checks
  if (config.auth.enabled && !isAuthenticated) {
    const loginPage = config.ui.pages.find(p => p.layout === 'auth');
    if (currentPage && !currentPage.isPublic) {
      currentPage = loginPage || currentPage;
    }
  }

  if (currentPage?.layout === 'auth' || (!isAuthenticated && config.auth.enabled && currentPage && !currentPage.isPublic)) {
    return (
      <RuntimeContext.Provider value={runtimeCtx}>
        <div style={{ fontFamily: 'Inter, -apple-system, sans-serif', background: colors.bg, minHeight: '100vh', color: colors.text }}>
          <RuntimeLoginPage onLogin={() => {
            const dash = config.ui.pages.find(p => p.layout === 'dashboard') || config.ui.pages.find(p => p.layout !== 'auth');
            if (dash) navigate(dash.route);
          }} />
        </div>
      </RuntimeContext.Provider>
    );
  }

  if (!currentPage) {
    currentPage = config.ui.pages[0];
  }

  const hasSidebar = config.ui.navigation.type === 'sidebar' || config.ui.navigation.type === 'both';

  return (
    <RuntimeContext.Provider value={runtimeCtx}>
      <div style={{ fontFamily: 'Inter, -apple-system, sans-serif', background: colors.bg, minHeight: '100vh', color: colors.text }}>
        <RuntimeNavbar onNavigate={navigate} currentRoute={currentRoute} />
        <div style={{ display: 'flex' }}>
          {hasSidebar && <RuntimeSidebar onNavigate={navigate} currentRoute={currentRoute} />}
          <main style={{ flex: 1, padding: 24, minHeight: 'calc(100vh - 56px)', overflow: 'auto' }}>
            {currentPage && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 1200, margin: '0 auto' }}>
                <h1 style={{ fontSize: 24, fontWeight: 700, color: colors.text, margin: 0 }}>{currentPage.name}</h1>
                {currentPage.components.filter(c => c.type !== 'navbar' && c.type !== 'sidebar').map(component => (
                  <RuntimeComponent key={component.id} component={component} />
                ))}
              </div>
            )}
          </main>
        </div>
        {/* Modal */}
        {modalContent && (
          <div onClick={() => setModalContent(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div onClick={e => e.stopPropagation()} style={{ background: colors.bgCard, borderRadius: 16, border: `1px solid ${colors.border}`, padding: 24, maxWidth: 500, width: '90%', maxHeight: '80vh', overflow: 'auto' }}>
              {modalContent}
            </div>
          </div>
        )}
      </div>
    </RuntimeContext.Provider>
  );
}
