// lib/services/ingestion-engine.ts
import { db } from '../db';
import type { ContentFeed } from '@prisma/client';

interface RawItem {
  title: string;
  url: string;
  content: string;
  publishedAt?: Date;
}

interface IngestResult {
  processed: number;
  saved: number;
  errors: string[];
}

const NETWORK_TIMEOUT_MS = 15000;
const MAX_RETRIES = 3;
const RATE_LIMIT_DELAY_MS = 1000;

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function generateSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').slice(0, 100);
}

function calculateTitleSimilarity(title1: string, title2: string): number {
  const words1 = Array.from(new Set(title1.toLowerCase().split(/\s+/)));
  const words2 = Array.from(new Set(title2.toLowerCase().split(/\s+/)));
  const intersection = words1.filter(w => words2.includes(w)).length;
  const union = Array.from(new Set([...words1, ...words2])).length;
  return union > 0 ? intersection / union : 0;
}

async function parseRSS(xmlText: string): Promise<RawItem[]> {
  const items: RawItem[] = [];
  const itemRegex = /<item[\s\S]*?<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xmlText)) !== null) {
    const itemXml = match[0];
    const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/i);
    const contentMatch = itemXml.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/i);
    const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    if (titleMatch && linkMatch) {
      items.push({
        title: decodeHtmlEntities(titleMatch[1].trim()),
        url: linkMatch[1].trim(),
        content: contentMatch ? decodeHtmlEntities(contentMatch[1].replace(/<[^>]+>/g, ' ').trim()) : '',
        publishedAt: pubDateMatch ? new Date(pubDateMatch[1]) : undefined,
      });
    }
  }

  return items;
}

class IngestionEngine {
  async run(feedIds?: string[]): Promise<IngestResult> {
    const feeds = feedIds 
      ? await db.contentFeed.findMany({ where: { id: { in: feedIds } } })
      : await db.contentFeed.findMany({ where: { status: 'ACTIVE' } });

    const result: IngestResult = { processed: 0, saved: 0, errors: [] };

    for (const feed of feeds) {
      try {
        const items = await this.fetchFeed(feed);
        
        for (const item of items) {
          result.processed++;
          
          if (item.title && item.url) {
            const saved = await this.saveTopic(item, feed);
            if (saved) result.saved++;
          }
        }

        await db.contentFeed.update({
          where: { id: feed.id },
          data: { lastPolled: new Date(), fetchErrorCount: 0 },
        });
      } catch (error: any) {
        result.errors.push(`${feed.sourceUrl}: ${error.message}`);
        await db.contentFeed.update({
          where: { id: feed.id },
          data: { fetchErrorCount: { increment: 1 } },
        });
      }
    }

    return result;
  }

  private async fetchFeed(feed: ContentFeed): Promise<RawItem[]> {
    let retries = 0;

    while (retries < MAX_RETRIES) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);

        const response = await fetch(feed.sourceUrl, {
          signal: controller.signal,
          headers: { 'User-Agent': 'AutonomousBlogBot/1.0' },
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const text = await response.text();
        return feed.feedType === 'RSS' ? parseRSS(text) : this.parseAPIResponse(text);
      } catch (error: any) {
        retries++;
        if (retries >= MAX_RETRIES) throw error;
        await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY_MS * retries));
      }
    }

    return [];
  }

  private async parseAPIResponse(text: string): Promise<RawItem[]> {
    try {
      const data = JSON.parse(text);
      const items: RawItem[] = [];
      
      const stories = data.top_stories || data.posts || data.data || [];
      for (const story of stories) {
        if (story.title && story.url) {
          items.push({
            title: story.title,
            url: story.url,
            content: story.text || story.excerpt || '',
            publishedAt: story.publishedAt ? new Date(story.publishedAt) : undefined,
          });
        }
      }
      
      return items;
    } catch {
      return [];
    }
  }

  private async saveTopic(item: RawItem, feed: ContentFeed): Promise<boolean> {
    // Check for similar titles (deduplication)
    const recentTopics = await db.topic.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      select: { title: true },
    });

    const isDuplicate = recentTopics.some(topic => 
      calculateTitleSimilarity(topic.title, item.title) > 0.85
    );

    if (isDuplicate) return false;

    // Create topic directly
    await db.topic.create({
      data: {
        title: item.title,
        slug: generateSlug(item.title),
        keywords: item.title.toLowerCase().split(/\s+/).slice(0, 10),
        trendingScore: feed.weight * 50,
      },
    });

    return true;
  }
}

export const ingestionEngine = new IngestionEngine();
export default IngestionEngine;