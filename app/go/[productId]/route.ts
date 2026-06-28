// app/go/[productId]/route.ts
import { PrismaClient } from '@prisma/client';
import { redirect } from 'next/navigation';

const db = new PrismaClient();

export async function GET(
  request: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  // Find affiliate product by slug in anchorKeywords
  const { productId } = await params;
  
  // Find affiliate product by slug in anchorKeywords
  const product = await db.affiliateDirectory.findFirst({
    where: { anchorKeywords: { has: productId } },
  });
  
  if (product && product.affiliateUrl) {
    // Track click
    await db.affiliateDirectory.update({
      where: { id: product.id },
      data: { clickCount: { increment: 1 } },
    });
    
    // Redirect to affiliate URL
    redirect(product.affiliateUrl);
  }
  
  // Fallback
  redirect('/');
}