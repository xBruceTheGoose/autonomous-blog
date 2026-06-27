// app/api/generate/route.ts
import { contentGenerator } from '@/lib/services/content-generator';

export const maxDuration = 300;

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.ORCHESTRATOR_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const result = await contentGenerator.run();
  return Response.json(result);
}