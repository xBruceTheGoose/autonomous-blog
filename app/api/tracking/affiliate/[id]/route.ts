// app/api/tracking/affiliate/[id]/route.ts
import { db } from '@/lib/db';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  await db.affiliateDirectory.updateMany({
    where: { anchorKeywords: { has: params.id } },
    data: { clickCount: { increment: 1 } },
  });
  
  return Response.json({ success: true });
}