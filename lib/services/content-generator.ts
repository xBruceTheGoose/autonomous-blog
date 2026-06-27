// lib/services/content-generator.ts
import { db } from '../db';
import { SYSTEM_PROMPT } from '../prompts/system-prompt';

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

// Simple enum to match schema
type ArticleStatus = 'DRAFT' | 'QUEUED' | 'READY_TO_PUBLISH' | 'PUBLISHED' | 'ARCHIVED';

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

    const sortedProducts = [...this.products].sort((a, b) => 
      (b.anchorKeywords[0]?.length || 0) - (a.anchorKeywords[0]?.length || 0)
    );

    for (const product of sortedProducts) {
      const maxMatches = product.maxPerArticle || 3;
      let matchCount = 0;

      for (const keyword of product.anchorKeywords) {
        if (matchCount >= maxMatches) break;

        const regex = new RegExp(`\\b(${keyword})\\b`, 'gi');
        result = result.replace(regex, (match) => {
          if (usedProductIds.has(product.id)) return match;
          if (matchCount >= maxMatches) return match;
          
          matchCount++;
          usedProductIds.add(product.id);
          
          return `[${match}](affiliate://${product.id})`;
        });
      }
    }

    return result;
  }
}

class ContentGenerator {
  private injector = new AffiliateLinkInjector();

  async run(topicsLimit = 5): Promise<GenerationResult> {
    await this.injector.loadProducts();

    const topics = await db.topic.findMany({
      where: { publishedAt: null },
      orderBy: { trendingScore: 'desc' },
      take: topicsLimit,
    });

    const result: GenerationResult = { processed: 0, generated: 0, errors: [] };

    for (const topic of topics) {
      result.processed++;

      try {
        const article = await this.generateWithLLM(topic);
        
        await db.article.create({
          data: {
            title: topic.title,
            slug: topic.slug,
            markdownBody: article.markdown,
            status: 'QUEUED' as ArticleStatus,
            seoMetadata: {
              ...article.seoMetadata,
              metaTitle: article.seoMetadata.metaTitle || topic.title,
              metaDescription: article.seoMetadata.metaDescription || `Analysis of ${topic.title}`,
            },
          },
        });

        await db.topic.update({
          where: { id: topic.id },
          data: { generatedAt: new Date() },
        });

        result.generated++;
      } catch (error: any) {
        result.errors.push(`Topic ${topic.title}: ${error.message}`);
      }
    }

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
    } catch (error) {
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