'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import styles from './page.module.css';

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */
interface StageInfo {
  name: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'skipped';
  duration?: number;
  details?: string;
  error?: string;
}

interface CompilationResult {
  success: boolean;
  config: Record<string, unknown> | null;
  metrics: {
    totalDuration: number;
    tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
    totalCost: number;
    validationScore: number;
    repairAttempts: number;
  };
  stages: StageInfo[];
  validationReport: { errors: unknown[]; warnings: unknown[]; score: number } | null;
  repairLog: string[];
  error?: string;
}

/* ─────────────────────────────────────────────
   Example Prompts
   ───────────────────────────────────────────── */
const EXAMPLE_PROMPTS = [
  { label: '🏢 CRM System', text: 'Build a CRM with login, contacts, dashboard, role-based access, and premium plan with payments. Admins can see analytics.' },
  { label: '📋 Project Manager', text: 'Create a project management tool with Kanban boards, team assignments, deadline tracking, and milestone views.' },
  { label: '🛒 E-Commerce', text: 'Build an e-commerce store with product catalog, shopping cart, checkout, order tracking, and customer reviews.' },
  { label: '🍽️ Restaurant Bookings', text: 'Create a restaurant reservation system with table management, menu display, and customer reviews.' },
];

/* ─────────────────────────────────────────────
   JSON Syntax Highlighter
   ───────────────────────────────────────────── */
function highlightJSON(json: string): string {
  return json
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"([^"]+)"(?=\s*:)/g, '<span class="json-key">"$1"</span>')
    .replace(/:\s*"([^"]*?)"/g, ': <span class="json-string">"$1"</span>')
    .replace(/:\s*(\d+\.?\d*)/g, ': <span class="json-number">$1</span>')
    .replace(/:\s*(true|false)/g, ': <span class="json-boolean">$1</span>')
    .replace(/:\s*(null)/g, ': <span class="json-null">$1</span>')
    .replace(/([{}[\]])/g, '<span class="json-brace">$1</span>');
}

/* ─────────────────────────────────────────────
   Stage Icon Component
   ───────────────────────────────────────────── */
function StageIcon({ status }: { status: StageInfo['status'] }) {
  switch (status) {
    case 'success': return <span className={styles.stageIconSuccess}>✓</span>;
    case 'error': return <span className={styles.stageIconError}>✗</span>;
    case 'running': return <span className={styles.stageIconRunning}>⟳</span>;
    case 'skipped': return <span className={styles.stageIconSkipped}>—</span>;
    default: return <span className={styles.stageIconPending}>○</span>;
  }
}

const STAGE_ICONS = ['🔍', '🏗️', '⚙️', '✅', '🔧', '🚀'];

/* ─────────────────────────────────────────────
   Main Page Component
   ───────────────────────────────────────────── */
export default function HomePage() {
  const [prompt, setPrompt] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [result, setResult] = useState<CompilationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'ui' | 'api' | 'db' | 'auth' | 'preview' | 'full'>('ui');
  const [error, setError] = useState<string | null>(null);
  const [stages, setStages] = useState<StageInfo[]>([]);
  const [stageIndex, setStageIndex] = useState(-1);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [serverProvider, setServerProvider] = useState<'openai' | 'gemini' | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    fetch('/api/config')
      .then(res => res.json())
      .then(data => {
        setDemoMode(Boolean(data.demoMode));
        setServerKeyConfigured(Boolean(data.hasServerKey));
        setServerProvider(data.provider ?? null);
      })
      .catch(() => {});
  }, []);

  const simulateStages = useCallback(() => {
    const stageNames = ['Intent Extraction', 'System Design', 'Schema Generation', 'Validation', 'Repair', 'Complete'];
    const initial: StageInfo[] = stageNames.map(name => ({ name, status: 'pending' }));
    setStages(initial);
    setStageIndex(0);

    // Simulate stages progressing (real updates come from the API response)
    let idx = 0;
    const interval = setInterval(() => {
      if (idx >= stageNames.length - 1) {
        clearInterval(interval);
        return;
      }
      setStages(prev => prev.map((s, i) => {
        if (i < idx) return { ...s, status: 'success' };
        if (i === idx) return { ...s, status: 'running' };
        return s;
      }));
      setStageIndex(idx);
      idx++;
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const handleCompile = async () => {
    if (!prompt.trim()) { setError('Please enter an application description'); return; }
    if (!demoMode && !apiKey.trim() && !serverKeyConfigured) {
      setError('Enter an API key, or run locally in demo mode (npm run dev).');
      return;
    }

    setError(null);
    setIsCompiling(true);
    setResult(null);
    setActiveTab('ui');
    const cleanup = simulateStages();

    try {
      const response = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      const data: CompilationResult = await response.json();

      if (!response.ok) {
        throw new Error((data as unknown as { error: string }).error || 'Compilation failed');
      }

      setResult(data);
      setStages(data.stages || []);

      // Load preview
      if (data.config && iframeRef.current) {
        const configStr = encodeURIComponent(JSON.stringify(data.config));
        iframeRef.current.src = `/preview?config=${configStr}`;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compilation failed');
      setStages(prev => prev.map((s, i) => {
        if (s.status === 'running') return { ...s, status: 'error', error: String(err) };
        if (s.status === 'pending') return s;
        return s;
      }));
    } finally {
      setIsCompiling(false);
      cleanup?.();
    }
  };

  const getTabContent = () => {
    if (!result?.config) return null;
    const config = result.config as Record<string, unknown>;
    switch (activeTab) {
      case 'ui': return JSON.stringify(config.ui, null, 2);
      case 'api': return JSON.stringify(config.api, null, 2);
      case 'db': return JSON.stringify(config.db, null, 2);
      case 'auth': return JSON.stringify(config.auth, null, 2);
      case 'full': return JSON.stringify(config, null, 2);
      default: return null;
    }
  };

  const tabContent = getTabContent();

  return (
    <div className={styles.page}>
      {/* Background gradient orbs */}
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />
      <div className={styles.bgOrb3} />

      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.logo}>
            <span className={styles.logoIcon}>⚡</span>
            <span className={styles.logoText}>AppForge</span>
          </div>
          <span className={styles.tagline}>Natural Language → Working Application</span>
        </div>
        <div className={styles.headerRight}>
          {demoMode ? (
            <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>🟢 Local demo — no API key</span>
          ) : (
            <div className={styles.apiKeyGroup}>
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                placeholder={
                  serverKeyConfigured
                    ? `Server key active (${serverProvider === 'openai' ? 'OpenAI' : 'Gemini'})`
                    : 'API Key (OpenAI sk-... or Gemini AIza...)'
                }
                className={`input ${styles.apiKeyInput}`}
              />
              {(apiKey || serverKeyConfigured) && (
                <span style={{ fontSize: 11, color: (apiKey ? apiKey.startsWith('sk-') : serverProvider === 'openai') ? '#10b981' : '#f59e0b', whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {apiKey
                    ? (apiKey.startsWith('sk-') ? '🟢 OpenAI' : '🟡 Gemini')
                    : serverProvider === 'openai'
                      ? '🟢 Server OpenAI'
                      : '🟡 Server Gemini'}
                </span>
              )}
              <button className="btn btn-ghost" onClick={() => setShowApiKey(!showApiKey)} style={{ fontSize: 12, padding: '6px 10px' }}>
                {showApiKey ? '🙈' : '👁️'}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className={styles.main}>
        {/* Left Panel */}
        <div className={styles.leftPanel}>
          {/* Prompt Input */}
          <section className={`glass ${styles.promptSection}`}>
            <h2 className={styles.sectionTitle}>Describe Your Application</h2>
            <textarea
              className={`input ${styles.promptInput}`}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Build a CRM with login, contacts, dashboard, role-based access, and premium plan with payments..."
              disabled={isCompiling}
            />
            <div className={styles.promptMeta}>
              <span className={styles.charCount}>{prompt.length} chars</span>
            </div>

            {/* Example Prompts */}
            <div className={styles.examples}>
              {EXAMPLE_PROMPTS.map(ex => (
                <button
                  key={ex.label}
                  className={styles.examplePill}
                  onClick={() => setPrompt(ex.text)}
                  disabled={isCompiling}
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {/* Compile Button */}
            <button
              className={`btn btn-primary ${styles.compileBtn} ${isCompiling ? styles.compileBtnLoading : ''}`}
              onClick={handleCompile}
              disabled={isCompiling || !prompt.trim()}
            >
              {isCompiling ? (
                <>
                  <span className={styles.spinner} />
                  Compiling...
                </>
              ) : (
                <>⚡ Compile Application</>
              )}
            </button>

            {error && (
              <div className={styles.errorBanner}>
                <span>⚠️</span> {error}
              </div>
            )}
          </section>

          {/* Pipeline Visualizer */}
          <section className={`glass ${styles.pipelineSection}`}>
            <h3 className={styles.sectionTitle}>Compilation Pipeline</h3>
            <div className={styles.pipeline}>
              {(stages.length > 0 ? stages : [
                { name: 'Intent Extraction', status: 'pending' as const },
                { name: 'System Design', status: 'pending' as const },
                { name: 'Schema Generation', status: 'pending' as const },
                { name: 'Validation', status: 'pending' as const },
                { name: 'Repair', status: 'pending' as const },
                { name: 'Complete', status: 'pending' as const },
              ]).map((stage, i) => (
                <div key={stage.name} className={`${styles.stageItem} ${styles[`stage_${stage.status}`]}`}>
                  <div className={styles.stageLine}>
                    {i > 0 && <div className={`${styles.stageConnector} ${stage.status !== 'pending' ? styles.stageConnectorActive : ''}`} />}
                  </div>
                  <div className={styles.stageContent}>
                    <div className={styles.stageHeader}>
                      <span className={styles.stageEmoji}>{STAGE_ICONS[i]}</span>
                      <StageIcon status={stage.status} />
                      <span className={styles.stageName}>{stage.name}</span>
                      {stage.duration && (
                        <span className={styles.stageDuration}>{(stage.duration / 1000).toFixed(1)}s</span>
                      )}
                    </div>
                    {stage.details && (
                      <p className={styles.stageDetails}>{stage.details}</p>
                    )}
                    {stage.error && (
                      <p className={styles.stageError}>{stage.error}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Metrics */}
          {result && (
            <section className={`glass ${styles.metricsSection}`}>
              <h3 className={styles.sectionTitle}>Compilation Metrics</h3>
              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <span className={styles.metricIcon}>⏱️</span>
                  <span className={styles.metricValue}>{(result.metrics.totalDuration / 1000).toFixed(1)}s</span>
                  <span className={styles.metricLabel}>Total Time</span>
                </div>
                <div className={styles.metricCard}>
                  <span className={styles.metricIcon}>🪙</span>
                  <span className={styles.metricValue}>{result.metrics.tokenUsage.totalTokens.toLocaleString()}</span>
                  <span className={styles.metricLabel}>Tokens Used</span>
                </div>
                <div className={styles.metricCard}>
                  <span className={styles.metricIcon}>💰</span>
                  <span className={styles.metricValue}>${result.metrics.totalCost.toFixed(4)}</span>
                  <span className={styles.metricLabel}>Est. Cost</span>
                </div>
                <div className={styles.metricCard}>
                  <span className={styles.metricIcon}>✅</span>
                  <span className={styles.metricValue}>{result.metrics.validationScore}%</span>
                  <span className={styles.metricLabel}>Validation</span>
                </div>
                <div className={styles.metricCard}>
                  <span className={styles.metricIcon}>🔧</span>
                  <span className={styles.metricValue}>{result.metrics.repairAttempts}</span>
                  <span className={styles.metricLabel}>Repairs</span>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Right Panel */}
        <div className={styles.rightPanel}>
          {result?.config ? (
            <>
              {/* Tabs */}
              <div className={styles.tabBar}>
                {(['ui', 'api', 'db', 'auth', 'full', 'preview'] as const).map(tab => (
                  <button
                    key={tab}
                    className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
                    onClick={() => setActiveTab(tab)}
                  >
                    {tab === 'ui' && '🎨 '}
                    {tab === 'api' && '🔌 '}
                    {tab === 'db' && '🗄️ '}
                    {tab === 'auth' && '🔐 '}
                    {tab === 'full' && '📋 '}
                    {tab === 'preview' && '👁️ '}
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Content Area */}
              {activeTab === 'preview' ? (
                <div className={styles.previewContainer}>
                  <iframe
                    ref={iframeRef}
                    className={styles.previewFrame}
                    title="App Preview"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  />
                </div>
              ) : (
                <div className={styles.configViewer}>
                  <div className={styles.configHeader}>
                    <span className={styles.configTitle}>{activeTab.toUpperCase()} Schema</span>
                    <button
                      className="btn btn-ghost"
                      style={{ fontSize: 12, padding: '4px 10px' }}
                      onClick={() => {
                        if (tabContent) navigator.clipboard.writeText(tabContent);
                      }}
                    >
                      📋 Copy
                    </button>
                  </div>
                  <pre className="code-block" style={{ maxHeight: 'calc(100vh - 220px)', overflow: 'auto', margin: 0, borderRadius: '0 0 16px 16px' }}>
                    <code dangerouslySetInnerHTML={{ __html: tabContent ? highlightJSON(tabContent) : '' }} />
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>🏗️</div>
              <h3>Ready to Build</h3>
              <p>Enter an application description and click Compile to generate a complete, working application configuration.</p>
              <div className={styles.emptyFeatures}>
                <div className={styles.emptyFeature}>
                  <span>🔍</span>
                  <div>
                    <strong>Intent Extraction</strong>
                    <p>Parses requirements into structured features</p>
                  </div>
                </div>
                <div className={styles.emptyFeature}>
                  <span>🏗️</span>
                  <div>
                    <strong>System Design</strong>
                    <p>Creates entities, pages, and API architecture</p>
                  </div>
                </div>
                <div className={styles.emptyFeature}>
                  <span>⚙️</span>
                  <div>
                    <strong>Schema Generation</strong>
                    <p>Produces UI, API, DB, and Auth configs</p>
                  </div>
                </div>
                <div className={styles.emptyFeature}>
                  <span>✅</span>
                  <div>
                    <strong>Validation & Repair</strong>
                    <p>Cross-layer validation with auto-repair</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
