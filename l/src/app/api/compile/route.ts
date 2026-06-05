import { NextRequest, NextResponse } from 'next/server';
import { compile } from '@/compiler/index';
import { mockCompile } from '@/compiler/mock';
import { resolveApiKey } from '@/lib/api-keys';
import { shouldUseMock } from '@/lib/demo-mode';

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { prompt, apiKey: clientKey } = body;

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Missing or invalid prompt' }, { status: 400 });
    }

    if (shouldUseMock(typeof clientKey === 'string' ? clientKey : undefined)) {
      const result = await mockCompile(prompt);
      return NextResponse.json(result);
    }

    const resolved = resolveApiKey(typeof clientKey === 'string' ? clientKey : undefined);
    if (!resolved) {
      return NextResponse.json({ error: 'No API key configured.' }, { status: 400 });
    }

    const result = await compile(prompt, resolved.apiKey, undefined, resolved.provider);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('Compilation error:', message);
    const status = message.toLowerCase().includes('quota') || message.includes('429') ? 429 : 500;
    return NextResponse.json({ error: message, success: false }, { status });
  }
}
