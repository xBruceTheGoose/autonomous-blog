// app/api/orchestrate/route.ts
import { orchestrator } from '@/lib/services/orchestrator';

export const maxDuration = 300;

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.ORCHESTRATOR_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const body = await request.json().catch(() => ({}));
  const force = body.force || false;
  
  const result = await orchestrator.run(force);
  return Response.json(result);
}