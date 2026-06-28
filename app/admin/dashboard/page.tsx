// app/admin/dashboard/page.tsx
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

interface DashboardStats {
  totalArticles: number;
  publishedArticles: number;
  pendingArticles: number;
  recentErrors: any[];
}

async function getDashboardStats(): Promise<DashboardStats> {
  const [totalArticles, publishedArticles, pendingArticles] = await Promise.all([
    db.article.count(),
    db.article.count({ where: { status: 'PUBLISHED' } }),
    db.article.count({ where: { status: 'READY_TO_PUBLISH' } }),
  ]);
  
  const recentErrors = await db.automationMetric.findMany({
    where: { metricType: { contains: 'error' } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  
  return { totalArticles, publishedArticles, pendingArticles, recentErrors };
}

export default async function AdminDashboard() {
  const stats = await getDashboardStats();
  
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Admin Dashboard</h1>
      
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="p-4 bg-white rounded shadow">
          <h3>Total Articles</h3>
          <p className="text-2xl font-bold">{stats.totalArticles}</p>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <h3>Published</h3>
          <p className="text-2xl font-bold">{stats.publishedArticles}</p>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <h3>Pending</h3>
          <p className="text-2xl font-bold">{stats.pendingArticles}</p>
        </div>
      </div>
      
      <div className="flex gap-4 mb-8">
        <form action="/api/orchestrate" method="POST">
          <input type="hidden" name="force" value="true" />
          <button className="px-4 py-2 bg-blue-600 text-white rounded">Force Scrape</button>
        </form>
        <form action="/api/generate" method="POST">
          <button className="px-4 py-2 bg-purple-600 text-white rounded">Force Generate</button>
        </form>
      </div>
    </div>
  );
}