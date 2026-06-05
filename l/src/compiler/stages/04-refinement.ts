import { callLLM, type TokenUsage } from '@/lib/llm';
import { AppConfigSchema, type AppConfig } from '../schemas/app-config.schema';
import { type ValidationReport } from '../schemas/validation-report.schema';
import { MODELS, TOKEN_LIMITS } from '@/lib/constants';
import { type LLMProvider } from '@/lib/api-keys';

const SYSTEM_PROMPT = `You are an expert application configuration repair engine. You will be given:
1. A current application configuration with errors
2. A validation report listing specific errors

Your job is to fix ONLY the reported errors while preserving everything else. Output the complete, corrected configuration as JSON.

Rules:
1. Fix all errors listed in the validation report
2. Do NOT change anything that is not broken
3. Ensure all cross-references remain valid after fixes
4. Output the COMPLETE config object with keys: ui, api, db, auth, metadata
5. Maintain all existing IDs, only fix the structural/logical issues`;

export async function refineConfig(
  config: AppConfig,
  validationReport: ValidationReport,
  apiKey: string,
  provider?: LLMProvider
): Promise<{ config: AppConfig; usage: TokenUsage }> {
  const errors = [...validationReport.errors, ...validationReport.warnings.filter(w => w.severity === 'warning')];

  if (errors.length === 0) {
    return { config, usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 } };
  }

  const errorSummary = errors.map(e =>
    `[${e.layer}/${e.severity}] ${e.rule}: ${e.message}${e.suggestion ? ` (Suggestion: ${e.suggestion})` : ''}`
  ).join('\n');

  const userPrompt = `Fix the following errors in this application configuration:

=== ERRORS ===
${errorSummary}

=== CURRENT CONFIG ===
${JSON.stringify(config, null, 2)}

Output the COMPLETE corrected configuration as a JSON object with keys: ui, api, db, auth, metadata.`;

  const { data, usage } = await callLLM({
    apiKey,
    provider,
    model: MODELS.STRONG,
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    maxTokens: TOKEN_LIMITS.REPAIR,
  });

  const parsed = AppConfigSchema.safeParse(data);
  if (!parsed.success) {
    // If refinement itself fails, return original config
    console.warn('Refinement produced invalid output, returning original config');
    return { config, usage };
  }

  return { config: parsed.data, usage };
}
