// app/api/tracking/affiliate/[id]/route.ts
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  let id: string;
  try {
    ({ id } = await params);
  } catch {
    return Response.json({ success: false, error: 'Invalid params' }, { status: 400 });
  }
  
  try {
    await db.affiliateDirectory.updateMany({
      where: { anchorKeywords: { has: id } },
      data: { clickCount: { increment: 1 } },
    });
  } catch (error) {
    // Log but don't fail
  }
  
  return Response.json({ success: true });
}