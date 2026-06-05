export const MODELS = {
  STRONG: 'gpt-4o',
  FAST: 'gpt-4o-mini',
} as const;

export const MODEL_PRICING = {
  'gpt-4o': { input: 2.5 / 1_000_000, output: 10.0 / 1_000_000 },
  'gpt-4o-mini': { input: 0.15 / 1_000_000, output: 0.6 / 1_000_000 },
} as const;

export const TOKEN_LIMITS = {
  INTENT: 4096,
  DESIGN: 8192,
  SCHEMA: 12000,
  REPAIR: 8192,
} as const;

export const DEFAULTS = {
  TEMPERATURE: 0.1,
  MAX_TOKENS: 8192,
  MAX_REPAIR_ATTEMPTS: 2,
  MAX_RETRIES: 2,
  RETRY_DELAY_MS: 1500,
} as const;

/** Gemini model mapping — flash-lite for cheap stages, flash for complex ones */
export const GEMINI_MODELS = {
  FAST: 'gemini-2.0-flash-lite',
  STRONG: 'gemini-2.0-flash',
} as const;

export const STAGE_NAMES = [
  'Intent Extraction',
  'System Design',
  'Schema Generation',
  'Validation',
  'Repair',
  'Complete',
] as const;

export type StageName = (typeof STAGE_NAMES)[number];
export type StageStatus = 'pending' | 'running' | 'success' | 'error' | 'skipped';
