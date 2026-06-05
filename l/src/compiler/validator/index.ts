import { type AppConfig } from '../schemas/app-config.schema';
import { type ValidationReport, type ValidationError } from '../schemas/validation-report.schema';
import { validateStructural } from './structural';
import { validateCrossLayer } from './cross-layer';
import { validateSemantic } from './semantic';

export function validateConfig(config: unknown): { report: ValidationReport; parsedConfig: AppConfig | null } {
  const allErrors: ValidationError[] = [];
  const allWarnings: ValidationError[] = [];
  let totalRules = 0;
  let passedRules = 0;

  // Phase 1: Structural Validation (Zod parsing)
  const { parsed, errors: structuralErrors } = validateStructural(config);
  totalRules += Math.max(structuralErrors.length, 1);

  if (structuralErrors.length > 0) {
    for (const err of structuralErrors) {
      if (err.severity === 'error') allErrors.push(err);
      else allWarnings.push(err);
    }
  } else {
    passedRules++;
  }

  // If we can't even parse the config, return early
  if (!parsed) {
    return {
      report: {
        valid: false,
        errors: allErrors,
        warnings: allWarnings,
        score: 0,
        checkedRules: totalRules,
        passedRules: 0,
      },
      parsedConfig: null,
    };
  }

  // Phase 2: Cross-Layer Validation
  const crossLayerErrors = validateCrossLayer(parsed);
  for (const err of crossLayerErrors) {
    totalRules++;
    if (err.severity === 'error') {
      allErrors.push(err);
    } else if (err.severity === 'warning') {
      allWarnings.push(err);
      passedRules++; // Warnings don't count as failures
    } else {
      allWarnings.push(err);
      passedRules++;
    }
  }
  if (crossLayerErrors.filter(e => e.severity === 'error').length === 0) {
    passedRules++;
    totalRules++;
  }

  // Phase 3: Semantic Validation
  const semanticErrors = validateSemantic(parsed);
  for (const err of semanticErrors) {
    totalRules++;
    if (err.severity === 'error') {
      allErrors.push(err);
    } else if (err.severity === 'warning') {
      allWarnings.push(err);
      passedRules++;
    } else {
      allWarnings.push(err);
      passedRules++;
    }
  }
  if (semanticErrors.filter(e => e.severity === 'error').length === 0) {
    passedRules++;
    totalRules++;
  }

  // Calculate score: 100 - (errors * 10 + warnings * 2), min 0
  const errorPenalty = allErrors.length * 10;
  const warningPenalty = allWarnings.length * 2;
  const score = Math.max(0, Math.min(100, 100 - errorPenalty - warningPenalty));

  return {
    report: {
      valid: allErrors.length === 0,
      errors: allErrors,
      warnings: allWarnings,
      score,
      checkedRules: totalRules,
      passedRules,
    },
    parsedConfig: parsed,
  };
}
