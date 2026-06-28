// app/api/tracking/affiliate/[id]/route.ts
import { db } from '@/lib/db';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  await db.affiliateDirectory.updateMany({
    where: { anchorKeywords: { has: id } },
    data: { clickCount: { increment: 1 } },
  });
  
  return Response.json({ success: true });
}