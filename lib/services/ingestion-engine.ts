// lib/services/ingestion-engine.ts
import { db } from '../db';
import type { ContentFeed } from '@prisma/client';
import Parser from 'rss-parser';
import { logger } from '../utils/logger';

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

const parser = new Parser({
  timeout: NETWORK_TIMEOUT_MS,
  headers: { 'User-Agent': 'AutonomousBlogBot/1.0' },
});

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

function calculateTitleSimilarity(title1: string, title2: string): number {
  const normalize = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2);
  const words1 = new Set(normalize(title1));
  const words2 = new Set(normalize(title2));

  if (words1.size === 0 || words2.size === 0) return 0;

  const intersection = Array.from(words1).filter(w => words2.has(w)).length;
  const union = new Set([...Array.from(words1), ...Array.from(words2)]).size;

  return intersection / union;
}

class IngestionEngine {
  async run(feedIds?: string[]): Promise<IngestResult> {
    logger.info('Starting ingestion run', { feedIds });
    const feeds = feedIds 
      ? await db.contentFeed.findMany({ where: { id: { in: feedIds } } })
      : await db.contentFeed.findMany({ where: { status: 'ACTIVE' } });

    const result: IngestResult = { processed: 0, saved: 0, errors: [] };

    for (const feed of feeds) {
      try {
        logger.info(`Fetching feed: ${feed.name || feed.sourceUrl}`);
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
        const errorMsg = `${feed.sourceUrl}: ${error.message}`;
        logger.error(`Error processing feed`, { feedId: feed.id, error: error.message });
        result.errors.push(errorMsg);
        await db.contentFeed.update({
          where: { id: feed.id },
          data: { fetchErrorCount: { increment: 1 } },
        });
      }
    }

    logger.info('Ingestion run complete', {
      processed: result.processed,
      saved: result.saved,
      errors: result.errors.length
    });
    return result;
  }

  private async fetchFeed(feed: ContentFeed): Promise<RawItem[]> {
    if (feed.feedType === 'RSS') {
      return this.fetchRSS(feed.sourceUrl);
    }
    return this.fetchAPI(feed.sourceUrl);
  }

  private async fetchRSS(url: string): Promise<RawItem[]> {
    let retries = 0;
    while (retries < MAX_RETRIES) {
      try {
        const feed = await parser.parseURL(url);
        return feed.items.map(item => ({
          title: item.title || '',
          url: item.link || '',
          content: item.contentSnippet || item.content || '',
          publishedAt: item.pubDate ? new Date(item.pubDate) : undefined,
        }));
      } catch (error: any) {
        retries++;
        if (retries >= MAX_RETRIES) throw error;
        logger.warn(`Retrying RSS fetch (${retries}/${MAX_RETRIES})`, { url, error: error.message });
        await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY_MS * retries));
      }
    }
    return [];
  }

  private async fetchAPI(url: string): Promise<RawItem[]> {
    let retries = 0;
    while (retries < MAX_RETRIES) {
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'AutonomousBlogBot/1.0' },
          next: { revalidate: 0 } // Ensure fresh fetch in Next.js environment
        } as any);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        const stories = data.top_stories || data.posts || data.data || [];

        return stories.map((story: any) => ({
          title: story.title || '',
          url: story.url || '',
          content: story.text || story.excerpt || '',
          publishedAt: story.publishedAt ? new Date(story.publishedAt) : undefined,
        }));
      } catch (error: any) {
        retries++;
        if (retries >= MAX_RETRIES) throw error;
        logger.warn(`Retrying API fetch (${retries}/${MAX_RETRIES})`, { url, error: error.message });
        await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY_MS * retries));
      }
    }
    return [];
  }

  private async saveTopic(item: RawItem, feed: ContentFeed): Promise<boolean> {
    const recentTopics = await db.topic.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      select: { title: true },
    });

    const isDuplicate = recentTopics.some(topic => 
      calculateTitleSimilarity(topic.title, item.title) > 0.85
    );

    if (isDuplicate) {
      logger.info(`Skipping duplicate topic: ${item.title}`);
      return false;
    }

    try {
      await db.topic.create({
        data: {
          title: item.title,
          slug: generateSlug(item.title),
          keywords: item.title.toLowerCase().split(/\s+/).slice(0, 10).filter(w => w.length > 3),
          trendingScore: feed.weight * 50,
        },
      });
      logger.info(`Saved new topic: ${item.title}`);
      return true;
    } catch (error: any) {
      // Handle slug collision
      if (error.code === 'P2002') {
        logger.warn(`Slug collision for topic: ${item.title}`);
        return false;
      }
      throw error;
    }
  }
}

export const ingestionEngine = new IngestionEngine();
export default IngestionEngine;
