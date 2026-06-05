'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import AppRenderer from '@/runtime/renderer';

function PreviewContent() {
  const searchParams = useSearchParams();
  const [config, setConfig] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const configParam = searchParams.get('config');
      if (configParam) {
        const decoded = decodeURIComponent(configParam);
        const parsed = JSON.parse(decoded);
        setConfig(parsed);
      }
    } catch (err) {
      setError('Failed to load application configuration');
      console.error(err);
    }

    // Also listen for postMessage from parent frame
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'LOAD_CONFIG' && event.data.config) {
        try {
          setConfig(event.data.config);
          setError(null);
        } catch (err) {
          setError('Failed to load configuration from parent');
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [searchParams]);

  if (error) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: '#0f172a', color: '#ef4444',
        fontFamily: 'Inter, sans-serif', fontSize: 16, padding: 40, textAlign: 'center'
      }}>
        <div>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: '#0f172a', color: '#94a3b8',
        fontFamily: 'Inter, sans-serif', gap: 16, textAlign: 'center', padding: 40
      }}>
        <div style={{ fontSize: 48 }}>🏗️</div>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: '#e2e8f0', margin: 0 }}>No Application Loaded</h2>
        <p style={{ fontSize: 14, maxWidth: 400 }}>
          Compile an application from the main interface to see a live preview here.
        </p>
      </div>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <AppRenderer config={config as any} />;
}

export default function PreviewPage() {
  return (
    <Suspense fallback={
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: '#0f172a', color: '#94a3b8',
        fontFamily: 'Inter, sans-serif'
      }}>
        Loading preview...
      </div>
    }>
      <PreviewContent />
    </Suspense>
  );
}
