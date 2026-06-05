import { NextResponse } from 'next/server';
import { getServerProvider, hasServerApiKey } from '@/lib/api-keys';
import { isDemoMode } from '@/lib/demo-mode';

export async function GET() {
  return NextResponse.json({
    demoMode: isDemoMode(),
    hasServerKey: hasServerApiKey(),
    provider: getServerProvider(),
  });
}
