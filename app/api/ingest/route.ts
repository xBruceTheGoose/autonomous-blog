// app/api/ingest/route.ts
import { ingestionEngine } from '@/lib/services/ingestion-engine';

export const maxDuration = 300;

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.ORCHESTRATOR_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const result = await ingestionEngine.run();
  return Response.json(result);
}