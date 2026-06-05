import { type AppConfig } from './schemas/app-config.schema';
import { type ValidationReport } from './schemas/validation-report.schema';
import { type TokenUsage } from '@/lib/llm';
import { type StageName, type StageStatus } from '@/lib/constants';
import { extractIntent } from './stages/01-intent-extraction';
import { generateDesign } from './stages/02-system-design';
import { generateSchemas } from './stages/03-schema-generation';
import { validateConfig } from './validator/index';
import { repairConfig } from './repair/index';
import { generateId, calculateCost, mergeTokenUsage } from '@/lib/utils';
import { MODELS } from '@/lib/constants';
import { type LLMProvider } from '@/lib/api-keys';

export interface PipelineStage {
  name: StageName;
  status: StageStatus;
  startTime?: number;
  endTime?: number;
  duration?: number;
  error?: string;
  details?: string;
}

export interface CompilationMetrics {
  totalDuration: number;
  tokenUsage: TokenUsage;
  totalCost: number;
  validationScore: number;
  repairAttempts: number;
  stageTimings: Record<string, number>;
}

export interface CompilationResult {
  success: boolean;
  config: AppConfig | null;
  metrics: CompilationMetrics;
  stages: PipelineStage[];
  validationReport: ValidationReport | null;
  repairLog: string[];
  error?: string;
}

export async function compile(
  prompt: string,
  apiKey: string,
  onStageUpdate?: (stages: PipelineStage[]) => void,
  provider?: LLMProvider
): Promise<CompilationResult> {
  const compilationId = generateId();
  const startTime = Date.now();
  let totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  const stageTimings: Record<string, number> = {};
  let repairAttempts = 0;
  let repairLog: string[] = [];

  const stages: PipelineStage[] = [
    { name: 'Intent Extraction', status: 'pending' },
    { name: 'System Design', status: 'pending' },
    { name: 'Schema Generation', status: 'pending' },
    { name: 'Validation', status: 'pending' },
    { name: 'Repair', status: 'pending' },
    { name: 'Complete', status: 'pending' },
  ];

  const updateStage = (index: number, update: Partial<PipelineStage>) => {
    stages[index] = { ...stages[index], ...update };
    onStageUpdate?.([...stages]);
  };

  try {
    // ── Stage 1: Intent Extraction ───────────────────────
    updateStage(0, { status: 'running', startTime: Date.now() });

    const { intent, usage: intentUsage } = await extractIntent(prompt, apiKey, provider);
    totalUsage = mergeTokenUsage(totalUsage, intentUsage);
    stageTimings['Intent Extraction'] = Date.now() - stages[0].startTime!;

    updateStage(0, {
      status: 'success',
      endTime: Date.now(),
      duration: stageTimings['Intent Extraction'],
      details: `Extracted ${intent.features.length} features, ${intent.entities.length} entities, ${intent.roles.length} roles`,
    });

    // ── Stage 2: System Design ───────────────────────────
    updateStage(1, { status: 'running', startTime: Date.now() });

    const { design, usage: designUsage } = await generateDesign(intent, apiKey, provider);
    totalUsage = mergeTokenUsage(totalUsage, designUsage);
    stageTimings['System Design'] = Date.now() - stages[1].startTime!;

    updateStage(1, {
      status: 'success',
      endTime: Date.now(),
      duration: stageTimings['System Design'],
      details: `Designed ${design.entities.length} entities, ${design.pages.length} pages, ${design.apiEndpoints.length} endpoints`,
    });

    // ── Stage 3: Schema Generation ───────────────────────
    updateStage(2, { status: 'running', startTime: Date.now() });

    const { ui, api, db, auth, usage: schemaUsage } = await generateSchemas(design, apiKey, provider);
    totalUsage = mergeTokenUsage(totalUsage, schemaUsage);
    stageTimings['Schema Generation'] = Date.now() - stages[2].startTime!;

    const appConfig: AppConfig = {
      ui,
      api,
      db,
      auth,
      metadata: {
        appName: intent.appName,
        version: '1.0.0',
        generatedAt: new Date().toISOString(),
        compilationId,
      },
    };

    updateStage(2, {
      status: 'success',
      endTime: Date.now(),
      duration: stageTimings['Schema Generation'],
      details: `Generated ${ui.pages.length} pages, ${api.endpoints.length} endpoints, ${db.tables.length} tables`,
    });

    // ── Stage 4: Validation ──────────────────────────────
    updateStage(3, { status: 'running', startTime: Date.now() });

    const { report, parsedConfig } = validateConfig(appConfig);
    stageTimings['Validation'] = Date.now() - stages[3].startTime!;

    const currentConfig = parsedConfig || appConfig;

    updateStage(3, {
      status: report.errors.length > 0 ? 'error' : 'success',
      endTime: Date.now(),
      duration: stageTimings['Validation'],
      details: `Score: ${report.score}/100 | ${report.errors.length} errors, ${report.warnings.length} warnings`,
    });

    // ── Stage 5: Repair (if needed) ──────────────────────
    let finalConfig = currentConfig;
    let finalReport = report;

    if (report.errors.length > 0 || report.score < 80) {
      updateStage(4, { status: 'running', startTime: Date.now() });

      const repairResult = await repairConfig(currentConfig, report, apiKey, undefined, provider);
      totalUsage = mergeTokenUsage(totalUsage, repairResult.totalUsage);
      repairAttempts = repairResult.attempts;
      repairLog = repairResult.repairLog;
      finalConfig = repairResult.config;
      finalReport = repairResult.finalReport;
      stageTimings['Repair'] = Date.now() - stages[4].startTime!;

      updateStage(4, {
        status: finalReport.errors.length === 0 ? 'success' : 'error',
        endTime: Date.now(),
        duration: stageTimings['Repair'],
        details: `${repairAttempts} attempts | Final score: ${finalReport.score}/100`,
      });
    } else {
      updateStage(4, { status: 'skipped', details: 'No repair needed' });
    }

    // ── Stage 6: Complete ────────────────────────────────
    const totalDuration = Date.now() - startTime;
    const totalCost = calculateCost(totalUsage, MODELS.STRONG) + calculateCost(totalUsage, MODELS.FAST);

    updateStage(5, {
      status: 'success',
      duration: totalDuration,
      details: `Completed in ${(totalDuration / 1000).toFixed(1)}s`,
    });

    return {
      success: true,
      config: finalConfig,
      metrics: {
        totalDuration,
        tokenUsage: totalUsage,
        totalCost,
        validationScore: finalReport.score,
        repairAttempts,
        stageTimings,
      },
      stages,
      validationReport: finalReport,
      repairLog,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);

    // Mark current running stage as error
    const runningIndex = stages.findIndex(s => s.status === 'running');
    if (runningIndex >= 0) {
      updateStage(runningIndex, { status: 'error', error: errorMsg, endTime: Date.now() });
    }

    return {
      success: false,
      config: null,
      metrics: {
        totalDuration: Date.now() - startTime,
        tokenUsage: totalUsage,
        totalCost: calculateCost(totalUsage, MODELS.STRONG),
        validationScore: 0,
        repairAttempts,
        stageTimings,
      },
      stages,
      validationReport: null,
      repairLog,
      error: errorMsg,
    };
  }
}
