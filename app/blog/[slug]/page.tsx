// app/blog/[slug]/page.tsx
import { notFound } from 'next/navigation';
import { PrismaClient } from '@prisma/client';
import type { Metadata } from 'next';

const db = new PrismaClient();

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

async function getArticle(slug: string) {
  return db.article.findUnique({
    where: { slug, status: 'PUBLISHED' },
  });
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  
  if (!article) {
    return { title: 'Article Not Found' };
  }
  
  const seo = article.seoMetadata as any;
  
  return {
    title: seo?.metaTitle || article.title,
    description: seo?.metaDescription,
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getArticle(slug);
  
  if (!article) {
    notFound();
  }
  
  // Increment view count
  db.article.update({
    where: { id: article.id },
    data: { viewCount: { increment: 1 } },
  }).catch(() => {});
  
  return (
    <article className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold mb-4">{article.title}</h1>
      <div 
        className="prose prose-lg max-w-none"
        dangerouslySetInnerHTML={{ __html: article.markdownBody }}
      />
    </article>
  );
}