import { type AppConfig } from '../schemas/app-config.schema';
import { type ValidationReport } from '../schemas/validation-report.schema';
import { type TokenUsage } from '@/lib/llm';
import { autoRepair } from './strategies';
import { refineConfig } from '../stages/04-refinement';
import { validateConfig } from '../validator/index';
import { mergeTokenUsage } from '@/lib/utils';
import { DEFAULTS } from '@/lib/constants';
import { type LLMProvider } from '@/lib/api-keys';

export interface RepairResult {
  config: AppConfig;
  attempts: number;
  finalReport: ValidationReport;
  totalUsage: TokenUsage;
  repairLog: string[];
}

export async function repairConfig(
  config: AppConfig,
  report: ValidationReport,
  apiKey: string,
  maxAttempts: number = DEFAULTS.MAX_REPAIR_ATTEMPTS,
  provider?: LLMProvider
): Promise<RepairResult> {
  let currentConfig = config;
  let currentReport = report;
  let totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  const repairLog: string[] = [];
  let attempts = 0;

  while (attempts < maxAttempts && !currentReport.valid) {
    attempts++;
    repairLog.push(`\n--- Repair Attempt ${attempts}/${maxAttempts} ---`);

    // Step 1: Try deterministic auto-repair first (free, fast)
    const allErrors = [...currentReport.errors, ...currentReport.warnings];
    const { config: autoFixed, fixed, remaining } = autoRepair(currentConfig, allErrors);

    if (fixed.length > 0) {
      repairLog.push(`Auto-repair fixed ${fixed.length} issues:`);
      fixed.forEach(f => repairLog.push(`  ✓ ${f}`));
      currentConfig = autoFixed;

      // Re-validate after auto-repair
      const { report: newReport, parsedConfig } = validateConfig(currentConfig);
      currentReport = newReport;
      if (parsedConfig) currentConfig = parsedConfig;

      if (currentReport.valid || currentReport.errors.length === 0) {
        repairLog.push('All errors resolved by auto-repair!');
        break;
      }
    }

    // Step 2: If errors remain, use targeted LLM repair
    if (currentReport.errors.length > 0 || currentReport.warnings.filter(w => w.severity === 'warning').length > 3) {
      repairLog.push(`Attempting LLM-targeted repair for ${currentReport.errors.length} remaining errors...`);

      try {
        const { config: refined, usage } = await refineConfig(currentConfig, currentReport, apiKey, provider);
        totalUsage = mergeTokenUsage(totalUsage, usage);
        currentConfig = refined;

        // Re-validate after LLM repair
        const { report: newReport, parsedConfig } = validateConfig(currentConfig);
        currentReport = newReport;
        if (parsedConfig) currentConfig = parsedConfig;

        repairLog.push(`LLM repair complete. Score: ${newReport.score}/100, Errors: ${newReport.errors.length}`);
      } catch (err) {
        repairLog.push(`LLM repair failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (currentReport.valid || currentReport.errors.length === 0) {
      repairLog.push('All critical errors resolved!');
      break;
    }
  }

  return {
    config: currentConfig,
    attempts,
    finalReport: currentReport,
    totalUsage,
    repairLog,
  };
}
