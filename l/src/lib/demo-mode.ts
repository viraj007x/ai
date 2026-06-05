import { hasServerApiKey } from './api-keys';

/** Local dev runs in demo mode unless an API key is configured. */
export function shouldUseMock(clientKey?: string): boolean {
  if (process.env.MOCK_LLM === 'false') return false;
  if (process.env.MOCK_LLM === 'true') return true;
  if (process.env.NODE_ENV === 'development') {
    return !hasServerApiKey() && !clientKey?.trim();
  }
  return false;
}

export function isDemoMode(): boolean {
  if (process.env.MOCK_LLM === 'true') return true;
  if (process.env.MOCK_LLM === 'false') return false;
  return process.env.NODE_ENV === 'development' && !hasServerApiKey();
}
