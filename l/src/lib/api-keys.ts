export type LLMProvider = 'openai' | 'gemini';

export function detectProvider(apiKey: string): LLMProvider {
  if (apiKey.startsWith('sk-')) return 'openai';
  if (apiKey.startsWith('AIza')) return 'gemini';
  return 'openai';
}

export interface ResolvedApiKey {
  apiKey: string;
  provider: LLMProvider;
  source: 'env' | 'client';
}

/** Prefer server env vars (Vercel), then client-provided key (local dev). */
export function resolveApiKey(clientKey?: string): ResolvedApiKey | null {
  const openaiEnv = process.env.OPENAI_API_KEY?.trim();
  if (openaiEnv) {
    return { apiKey: openaiEnv, provider: 'openai', source: 'env' };
  }

  const geminiEnv =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (geminiEnv) {
    return { apiKey: geminiEnv, provider: 'gemini', source: 'env' };
  }

  const trimmedClient = clientKey?.trim();
  if (trimmedClient) {
    return {
      apiKey: trimmedClient,
      provider: detectProvider(trimmedClient),
      source: 'client',
    };
  }

  return null;
}

export function hasServerApiKey(): boolean {
  return Boolean(
    process.env.OPENAI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  );
}

export function getServerProvider(): LLMProvider | null {
  if (process.env.OPENAI_API_KEY?.trim()) return 'openai';
  if (
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  ) {
    return 'gemini';
  }
  return null;
}
