import { parseProductFromHtml, ParsedProduct } from './retailer-adapters.js';

export type { ParsedProduct };

export interface ProductData {
  name: string;
  price: number | null;
  imageUrl: string | null;
  sourceUrl: string;
}

export function toProductData(p: ParsedProduct): ProductData {
  return {
    name: p.title,
    price: p.price,
    imageUrl: p.image,
    sourceUrl: p.canonicalUrl,
  };
}

// Rotate User-Agent strings to reduce bot detection
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

// --------------- Fetch page server-side ---------------

async function fetchPage(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': getRandomUserAgent(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'follow',
    });

    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Retry with a different User-Agent if first attempt fails
async function fetchPageWithRetry(url: string, maxRetries = 2): Promise<string | null> {
  for (let i = 0; i <= maxRetries; i++) {
    const html = await fetchPage(url);
    if (html && html.length > 1000 && !html.includes('Robot Check') && !html.includes('api-services-support@amazon.com')) {
      return html;
    }
    if (i < maxRetries) {
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
  return null;
}

// --------------- ASIN helpers (kept for server/index.ts and tests) ---------------

export function extractAsin(url: string): string | null {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /\/ASIN\/([A-Z0-9]{10})/i,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export function isAmazonUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function isWalmartUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /^(www\.)?walmart\.(com|ca)$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

// --------------- Main entry point ---------------

export async function scrapeProduct(url: string): Promise<ParsedProduct | null> {
  const html = await fetchPageWithRetry(url);
  if (!html) return null;
  return parseProductFromHtml(html, url);
}
