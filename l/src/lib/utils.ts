import { MODEL_PRICING } from './constants';

export function generateId(): string {
  return 'xxxx-xxxx-4xxx-yxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  }) + '-' + Date.now().toString(36);
}

export function calculateCost(
  usage: { promptTokens: number; completionTokens: number },
  model: string
): number {
  const pricing = MODEL_PRICING[model as keyof typeof MODEL_PRICING];
  if (!pricing) return 0;
  return usage.promptTokens * pricing.input + usage.completionTokens * pricing.output;
}

export function safeJsonParse(str: string): { data: unknown; error: string | null } {
  try {
    return { data: JSON.parse(str), error: null };
  } catch {
    // Attempt basic repairs
    let repaired = str.trim();
    // Remove markdown code fences
    repaired = repaired.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    // Fix trailing commas before closing braces/brackets
    repaired = repaired.replace(/,\s*([}\]])/g, '$1');
    // Try to find the JSON object/array in the string
    const jsonMatch = repaired.match(/[\[{][\s\S]*[}\]]/);
    if (jsonMatch) {
      try {
        return { data: JSON.parse(jsonMatch[0]), error: null };
      } catch (e2) {
        return { data: null, error: `JSON parse failed after repair: ${e2}` };
      }
    }
    return { data: null, error: `Invalid JSON: ${str.substring(0, 100)}...` };
  }
}

export function truncate(str: string, max: number): string {
  if (str.length <= max) return str;
  return str.substring(0, max - 3) + '...';
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function mergeTokenUsage(
  ...usages: { promptTokens: number; completionTokens: number; totalTokens: number }[]
): { promptTokens: number; completionTokens: number; totalTokens: number } {
  return usages.reduce(
    (acc, u) => ({
      promptTokens: acc.promptTokens + u.promptTokens,
      completionTokens: acc.completionTokens + u.completionTokens,
      totalTokens: acc.totalTokens + u.totalTokens,
    }),
    { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
  );
}
