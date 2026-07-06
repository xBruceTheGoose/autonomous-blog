// lib/services/content-generator.ts
import { db } from '../db';
import { SYSTEM_PROMPT } from '../prompts/system-prompt';
import { ArticleStatus } from '@prisma/client';
import { logger } from '../utils/logger';

interface GeneratedArticle {
  markdown: string;
  seoMetadata: {
    metaTitle: string;
    metaDescription: string;
    focusKeyword: string;
    tags: string[];
  };
  wordCount: number;
}

interface GenerationResult {
  processed: number;
  generated: number;
  errors: string[];
}

interface AffiliateProduct {
  id: string;
  productName: string;
  affiliateUrl: string;
  anchorKeywords: string[];
  maxPerArticle: number;
  minDistance: number;
}

class AffiliateLinkInjector {
  private products: AffiliateProduct[] = [];

  async loadProducts(): Promise<void> {
    this.products = await db.affiliateDirectory.findMany({
      where: { isActive: true },
      select: {
        id: true,
        productName: true,
        affiliateUrl: true,
        anchorKeywords: true,
        maxPerArticle: true,
        minDistance: true,
      },
    });
  }

  getProducts(): AffiliateProduct[] {
    return this.products;
  }

  inject(markdown: string): string {
    let result = markdown;
    const usedProductIds = new Set<string>();
    // Track positions of injected links to respect minDistance
    const injectedPositions: number[] = [];

    const sortedProducts = [...this.products].sort((a, b) => 
      (b.anchorKeywords[0]?.length || 0) - (a.anchorKeywords[0]?.length || 0)
    );

    for (const product of sortedProducts) {
      const maxMatches = product.maxPerArticle || 3;
      const minDistance = product.minDistance || 150;
      let matchCount = 0;

      for (const keyword of product.anchorKeywords) {
        if (matchCount >= maxMatches) break;

        const regex = new RegExp(`\\b(${keyword})\\b`, 'gi');
        let match;

        // Use a loop to handle matches and check distance
        while ((match = regex.exec(result)) !== null) {
          const matchPos = match.index;
          
          // Check distance from other injected links
          const tooClose = injectedPositions.some(pos => Math.abs(pos - matchPos) < minDistance);

          if (tooClose || usedProductIds.has(product.id) || matchCount >= maxMatches) {
            continue;
          }

          const replacement = `[${match[1]}](affiliate://${product.id})`;
          const before = result.slice(0, matchPos);
          const after = result.slice(matchPos + match[1].length);

          result = before + replacement + after;
          injectedPositions.push(matchPos);
          usedProductIds.add(product.id);
          matchCount++;
          
          // Adjust regex index for replacement length change
          regex.lastIndex = matchPos + replacement.length;
        }
      }
    }

    return result;
  }
}

class ContentGenerator {
  private injector = new AffiliateLinkInjector();

  async run(topicsLimit = 5): Promise<GenerationResult> {
    logger.info('Starting content generation run', { topicsLimit });
    await this.injector.loadProducts();

    const topics = await db.topic.findMany({
      where: { generatedAt: null },
      orderBy: { trendingScore: 'desc' },
      take: topicsLimit,
    });

    const result: GenerationResult = { processed: 0, generated: 0, errors: [] };

    for (const topic of topics) {
      result.processed++;

      try {
        logger.info(`Generating content for topic: ${topic.title}`);
        const article = await this.generateWithLLM(topic);
        
        await db.$transaction(async (tx) => {
          await tx.article.create({
            data: {
              title: topic.title,
              slug: topic.slug,
              markdownBody: article.markdown,
              status: ArticleStatus.QUEUED,
              seoMetadata: {
                ...article.seoMetadata,
                metaTitle: article.seoMetadata.metaTitle || topic.title,
                metaDescription: article.seoMetadata.metaDescription || `Analysis of ${topic.title}`,
              },
            },
          });

          await tx.topic.update({
            where: { id: topic.id },
            data: { generatedAt: new Date() },
          });
        });

        result.generated++;
        logger.info(`Successfully generated article for topic: ${topic.title}`);
      } catch (error: any) {
        logger.error(`Error generating article`, { topicTitle: topic.title, error: error.message });
        result.errors.push(`Topic ${topic.title}: ${error.message}`);
      }
    }

    logger.info('Content generation run complete', {
      processed: result.processed,
      generated: result.generated,
      errors: result.errors.length
    });
    return result;
  }

  private async generateWithLLM(topic: { title: string; keywords: string[] }): Promise<GeneratedArticle> {
    const products = this.injector.getProducts();
    const affiliateHints = products
      .map(p => `- ${p.productName}: Mention for ${p.anchorKeywords.join(', ')}`)
      .join('\n');

    const userContent = `Write a comprehensive article about "${topic.title}". Target the intersection of Web3 and AI technologies.\n\n${affiliateHints ? `Affiliate hints:\n${affiliateHints}` : ''}`;

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'anthropic/claude-3-haiku:beta',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userContent },
          ],
          max_tokens: 2000,
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        throw new Error(`LLM API error: ${response.status}`);
      }

      const data = await response.json();
      const markdown = data.choices[0].message.content;
      const markdownWithLinks = this.injector.inject(markdown);

      const wordCount = markdownWithLinks.match(/\b\w+\b/g)?.length || 0;

      return {
        markdown: markdownWithLinks,
        seoMetadata: {
          metaTitle: topic.title,
          metaDescription: topic.keywords.slice(0, 3).join(', '),
          focusKeyword: topic.keywords[0] || topic.title.split(' ')[0],
          tags: topic.keywords.slice(0, 5),
        },
        wordCount,
      };
    } catch (error: any) {
      logger.warn(`LLM generation failed, using placeholder`, { topicTitle: topic.title, error: error.message });
      return {
        markdown: `# ${topic.title}\n\nPlaceholder content. LLM generation failed.`,
        seoMetadata: {
          metaTitle: topic.title,
          metaDescription: `Analysis of ${topic.title}`,
          focusKeyword: topic.keywords[0] || '',
          tags: topic.keywords,
        },
        wordCount: 10,
      };
    }
  }
}

export const contentGenerator = new ContentGenerator();
export default ContentGenerator;
