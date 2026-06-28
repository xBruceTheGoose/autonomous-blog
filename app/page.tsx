// app/page.tsx
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

export default async function Home() {
  const featuredArticles = await db.article.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { publishedAt: 'desc' },
    take: 6,
  });
  
  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <header className="text-center mb-12">
        <h1 className="text-5xl font-bold mb-4">
          Autonomous Blog
        </h1>
        <p className="text-xl text-gray-600">
          Automated insights on Web3, AI, and emerging tech
        </p>
      </header>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
        {featuredArticles.map((article) => (
          <article key={article.id} className="border rounded-lg p-6">
            <h2 className="text-xl font-bold mb-2">{article.title}</h2>
            <p className="text-gray-600 mb-4 line-clamp-3">
              {typeof article.seoMetadata === 'object' && article.seoMetadata 
                ? (article.seoMetadata as any).metaDescription 
                : 'Read more...'}
            </p>
            <a 
              href={`/blog/${article.slug}`}
              className="text-blue-600 font-medium hover:underline"
            >
              Read Article →
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}