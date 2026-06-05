import OpenAI from 'openai';
import { DEFAULTS, GEMINI_MODELS, MODELS } from './constants';
import { detectProvider, type LLMProvider } from './api-keys';
import { safeJsonParse, sleep } from './utils';

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LLMOptions {
  apiKey: string;
  provider?: LLMProvider;
  model?: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMResponse<T = unknown> {
  data: T;
  usage: TokenUsage;
}

function isQuotaOrAuthError(message: string): boolean {
  const msg = message.toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('429') ||
    msg.includes('invalid_api_key') ||
    msg.includes('api_key_invalid') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('rate_limit') ||
    msg.includes('billing') ||
    msg.includes('resource_exhausted') ||
    msg.includes('insufficient_quota')
  );
}

export function formatLLMError(err: unknown, provider: LLMProvider): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (!isQuotaOrAuthError(raw)) return raw;

  if (provider === 'openai') {
    return (
      'OpenAI quota exceeded. Add billing at platform.openai.com/account/billing, ' +
      'wait for your usage window to reset, or switch to a Gemini key (AIza...) in Vercel env as GEMINI_API_KEY.'
    );
  }

  return (
    'Gemini quota exceeded. Free tier allows ~15 requests/minute and limited daily usage. ' +
    'Wait a few minutes, enable billing in Google AI Studio, or use an OpenAI key with billing as OPENAI_API_KEY.'
  );
}

function mapToGeminiModel(model: string): string {
  if (model.startsWith('gpt-4o-mini')) return GEMINI_MODELS.FAST;
  if (model.startsWith('gpt-4o')) return GEMINI_MODELS.STRONG;
  return model;
}

/* ── OpenAI Provider ─────────────────────────── */
async function callOpenAI<T>(options: LLMOptions): Promise<LLMResponse<T>> {
  const {
    apiKey,
    model = MODELS.STRONG,
    systemPrompt,
    userPrompt,
    temperature = DEFAULTS.TEMPERATURE,
    maxTokens = DEFAULTS.MAX_TOKENS,
  } = options;

  const client = new OpenAI({ apiKey });

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature,
    max_tokens: maxTokens,
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error('Empty response from OpenAI');

  const { data, error } = safeJsonParse(content);
  if (error || data === null) throw new Error(`Failed to parse OpenAI response: ${error}`);

  return {
    data: data as T,
    usage: {
      promptTokens: response.usage?.prompt_tokens ?? 0,
      completionTokens: response.usage?.completion_tokens ?? 0,
      totalTokens: response.usage?.total_tokens ?? 0,
    },
  };
}

/* ── Google Gemini Provider ──────────────────── */
async function callGemini<T>(options: LLMOptions): Promise<LLMResponse<T>> {
  const {
    apiKey,
    model = GEMINI_MODELS.STRONG,
    systemPrompt,
    userPrompt,
    temperature = DEFAULTS.TEMPERATURE,
    maxTokens = DEFAULTS.MAX_TOKENS,
  } = options;

  const geminiModel = mapToGeminiModel(model);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey}`;

  const body = {
    contents: [
      {
        parts: [{ text: `${systemPrompt}\n\n---\n\n${userPrompt}` }],
      },
    ],
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      responseMimeType: 'application/json',
    },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errBody}`);
  }

  const result = await response.json();
  const content = result.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) throw new Error('Empty response from Gemini');

  const { data, error } = safeJsonParse(content);
  if (error || data === null) throw new Error(`Failed to parse Gemini response: ${error}`);

  const promptTokens = result.usageMetadata?.promptTokenCount ?? 0;
  const completionTokens = result.usageMetadata?.candidatesTokenCount ?? 0;

  return {
    data: data as T,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    },
  };
}

/* ── Unified Caller ──────────────────────────── */
export async function callLLM<T = unknown>(options: LLMOptions): Promise<LLMResponse<T>> {
  const provider = options.provider || detectProvider(options.apiKey);

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < DEFAULTS.MAX_RETRIES; attempt++) {
    try {
      if (provider === 'gemini') {
        return await callGemini<T>(options);
      }
      return await callOpenAI<T>(options);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      if (isQuotaOrAuthError(lastError.message)) {
        throw new Error(formatLLMError(lastError, provider));
      }

      if (attempt < DEFAULTS.MAX_RETRIES - 1) {
        await sleep(DEFAULTS.RETRY_DELAY_MS * Math.pow(2, attempt));
      }
    }
  }

  throw lastError ?? new Error('LLM call failed after retries');
}

export { detectProvider };
