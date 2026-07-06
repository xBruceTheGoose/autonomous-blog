// app/api/tracking/affiliate/[id]/route.ts
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let id: string;
  try {
    ({ id } = await params);
  } catch {
    return new Response('Bad Request', { status: 400 });
  }
  
  try {
    await db.affiliateDirectory.updateMany({
      where: { anchorKeywords: { has: id } },
      data: { clickCount: { increment: 1 } },
    });
  } catch {}
  
  return Response.json({ success: true });
}