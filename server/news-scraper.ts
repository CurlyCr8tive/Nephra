/**
 * News Aggregation Service for kidney health articles
 * Aggregates content from multiple sources:
 * - Perplexity API (real-time news)
 * - RSS Feeds (NKF, NIH, MedlinePlus)
 * - PubMed (research abstracts)
 * - Curated fallback content
 */

import { fetchRSSFeeds, RSSArticle } from './rss-feed-service';
import { fetchPubMedArticles, PubMedArticle } from './pubmed-service';
import { fetchPerplexityNews, PerplexityNewsArticle } from './perplexity-news-service';

export interface NewsArticle {
  id: string;
  title: string;
  date: string;
  summary: string;
  source: string;
  link: string;
  category: 'research' | 'treatment' | 'policy' | 'prevention' | 'general';
  relevanceScore: number;
  sourceType?: 'perplexity' | 'rss' | 'pubmed' | 'curated';
}

// Cache for aggregated news to avoid excessive API calls
let newsCache: NewsArticle[] = [];
let lastFetchTime: number = 0;
let activeSourcesList: string[] = [];
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

/**
 * Convert RSS articles to unified format
 */
function convertRSSArticles(articles: RSSArticle[]): NewsArticle[] {
  return articles.map((article, index) => ({
    ...article,
    relevanceScore: 90 - index, // Patient-facing news from health agencies ranks first
    sourceType: 'rss' as const
  }));
}

/**
 * Convert PubMed articles to unified format
 */
function convertPubMedArticles(articles: PubMedArticle[]): NewsArticle[] {
  return articles.map((article, index) => ({
    id: article.id,
    title: article.title,
    date: article.date,
    summary: article.summary,
    source: article.journal || article.source,
    link: article.link,
    category: 'research' as const,
    relevanceScore: 75 - index, // Research papers rank below agency news
    sourceType: 'pubmed' as const
  }));
}

/**
 * Convert Perplexity articles to unified format
 */
function convertPerplexityArticles(articles: PerplexityNewsArticle[]): NewsArticle[] {
  return articles.map(article => ({
    ...article,
    sourceType: 'perplexity' as const
  }));
}

/**
 * Deduplicate articles by title similarity
 */
function deduplicateArticles(articles: NewsArticle[]): NewsArticle[] {
  const seen = new Map<string, NewsArticle>();
  
  for (const article of articles) {
    // Create a normalized key from the title
    const key = article.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 50);
    
    // Keep the article with the highest relevance score
    if (!seen.has(key) || (seen.get(key)?.relevanceScore || 0) < article.relevanceScore) {
      seen.set(key, article);
    }
  }
  
  return Array.from(seen.values());
}

/**
 * Fetches the latest kidney health news from all sources
 * Uses caching to prevent excessive API calls
 */
export async function fetchLatestKidneyNews(limit: number = 15, forceRefresh: boolean = false): Promise<NewsArticle[]> {
  const now = Date.now();
  
  // Return cached data if available and not expired
  if (!forceRefresh && newsCache.length > 0 && (now - lastFetchTime) < CACHE_DURATION) {
    console.log('📰 Returning cached news articles');
    return newsCache.slice(0, limit);
  }
  
  console.log('📰 Fetching fresh kidney health news from all sources...');
  
  const allArticles: NewsArticle[] = [];
  
  try {
    // Fetch from all sources in parallel
    const [perplexityArticles, rssArticles, pubmedArticles] = await Promise.allSettled([
      fetchPerplexityNews(),
      fetchRSSFeeds(),
      fetchPubMedArticles(8)
    ]);
    
    // Track which sources succeeded for accurate reporting
    const activeSources: string[] = [];
    
    // Process Perplexity results (highest priority - real-time)
    if (perplexityArticles.status === 'fulfilled' && perplexityArticles.value.length > 0) {
      console.log(`✅ Perplexity: ${perplexityArticles.value.length} articles`);
      allArticles.push(...convertPerplexityArticles(perplexityArticles.value));
      activeSources.push('Perplexity AI');
    } else {
      console.log('⚠️ Perplexity: No articles or failed');
    }
    
    // Process RSS results
    if (rssArticles.status === 'fulfilled' && rssArticles.value.length > 0) {
      console.log(`✅ RSS Feeds: ${rssArticles.value.length} articles`);
      allArticles.push(...convertRSSArticles(rssArticles.value));
      activeSources.push('RSS Feeds');
    } else {
      console.log('⚠️ RSS Feeds: No articles or failed');
    }
    
    // Process PubMed results
    if (pubmedArticles.status === 'fulfilled' && pubmedArticles.value.length > 0) {
      console.log(`✅ PubMed: ${pubmedArticles.value.length} articles`);
      allArticles.push(...convertPubMedArticles(pubmedArticles.value));
      activeSources.push('PubMed Research');
    } else {
      console.log('⚠️ PubMed: No articles or failed');
    }
    
    // Store active sources for API response
    activeSourcesList = activeSources;
    
    // If we got articles from any source, process them
    if (allArticles.length > 0) {
      // Deduplicate and sort by relevance
      const uniqueArticles = deduplicateArticles(allArticles);
      uniqueArticles.sort((a, b) => b.relevanceScore - a.relevanceScore);
      
      // Update cache
      newsCache = uniqueArticles;
      lastFetchTime = now;
      
      console.log(`📰 Total unique articles: ${uniqueArticles.length}`);
      return uniqueArticles.slice(0, limit);
    }
    
  } catch (error) {
    console.error('Error in news aggregation:', error);
  }
  
  // Fallback to curated content if all sources fail
  console.log('⚠️ All sources failed, returning curated fallback content');
  return getCuratedFallbackNews().slice(0, limit);
}

/**
 * Fetch news by category
 */
export async function fetchNewsByCategory(
  category: NewsArticle['category'], 
  limit: number = 10
): Promise<NewsArticle[]> {
  const allNews = await fetchLatestKidneyNews(50);
  return allNews
    .filter(article => article.category === category)
    .slice(0, limit);
}

/**
 * Force refresh the news cache
 */
export async function refreshNewsCache(): Promise<NewsArticle[]> {
  return fetchLatestKidneyNews(20, true);
}

/**
 * Get the current cache status
 */
export function getNewsCacheStatus(): { 
  articleCount: number; 
  lastUpdate: Date | null; 
  isExpired: boolean;
  activeSources: string[];
} {
  return {
    articleCount: newsCache.length,
    lastUpdate: lastFetchTime ? new Date(lastFetchTime) : null,
    isExpired: (Date.now() - lastFetchTime) > CACHE_DURATION,
    activeSources: activeSourcesList.length > 0 ? activeSourcesList : ['Curated Content']
  };
}

/**
 * Fallback for when every live source fails: real news pages from trusted
 * organizations. These are not articles, so they carry no invented headlines,
 * claims, or dates. Links checked 2026-12-03.
 */
function getCuratedFallbackNews(): NewsArticle[] {
  const page = (
    id: string,
    title: string,
    summary: string,
    source: string,
    link: string,
    category: NewsArticle['category'],
  ): NewsArticle => ({ id, title, date: 'Updated regularly', summary, source, link, category, relevanceScore: 70, sourceType: 'curated' });

  return [
    page('curated_niddk', 'Kidney research news from NIDDK', "News releases from the NIH institute that funds most U.S. kidney research.", 'NIDDK', 'https://www.niddk.nih.gov/news', 'research'),
    page('curated_nkf', 'National Kidney Foundation news', 'News and patient stories from the National Kidney Foundation.', 'National Kidney Foundation', 'https://www.kidney.org/news', 'general'),
    page('curated_akf', 'American Kidney Fund newsroom', 'News, policy updates, and patient resources from the American Kidney Fund.', 'American Kidney Fund', 'https://www.kidneyfund.org/about-us/newsroom', 'policy'),
    page('curated_unos', 'Transplant news from UNOS', 'Updates on the U.S. organ transplant system.', 'UNOS', 'https://unos.org/news/', 'treatment'),
    page('curated_cms', 'Medicare news from CMS', 'Announcements about Medicare, including coverage for dialysis and transplant.', 'CMS', 'https://www.cms.gov/about-cms/contact/newsroom', 'policy'),
    page('curated_trials', 'Kidney clinical trials', 'How clinical trials work and how to find one you might join.', 'American Kidney Fund', 'https://www.kidneyfund.org/treatments/clinical-trials-for-kidney-disease', 'research'),
  ];
}
