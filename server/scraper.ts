import { JSDOM } from 'jsdom';

export interface ProductData {
  name: string;
  price: number | null;
  imageUrl: string | null;
  sourceUrl: string;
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
    // Brief delay before retry
    if (i < maxRetries) {
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
  return null;
}

// --------------- Price extraction ---------------

function extractPriceFromJsonLd(html: string): number | null {
  const jsonLdRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      const items = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      for (const item of items) {
        if (item['@type'] === 'Product' && item.offers) {
          const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
          if (offers) {
            const p = parseFloat(offers.price || offers.lowPrice || offers.highPrice);
            if (!isNaN(p) && p > 0) return p;
          }
          if (offers['@type'] === 'AggregateOffer') {
            const p = parseFloat(offers.lowPrice || offers.highPrice || offers.price);
            if (!isNaN(p) && p > 0) return p;
          }
        }
      }
    } catch { /* continue */ }
  }
  return null;
}

function extractPriceFromMeta(doc: Document): number | null {
  const metaSelectors = [
    'meta[name="twitter:data1"]',
    'meta[property="og:price:amount"]',
    'meta[property="product:price:amount"]',
    'meta[name="price"]',
    'meta[property="price"]',
  ];
  for (const sel of metaSelectors) {
    const el = doc.querySelector(sel);
    if (el) {
      const content = el.getAttribute('content') || el.getAttribute('value');
      if (content) {
        const m = content.match(/[\d,]+\.?\d*/);
        if (m) return parseFloat(m[0].replace(/,/g, ''));
      }
    }
  }
  return null;
}

function extractPriceFromSelectors(doc: Document): number | null {
  const selectors = [
    '.a-price .a-offscreen',
    '#priceblock_ourprice',
    '#priceblock_dealprice',
    '.priceToPay .a-offscreen',
    '#price_inside_buybox',
    '.a-price-whole',
    '#corePrice_feature_div .a-offscreen',
    '.apexPriceToPay .a-offscreen',
    '#tp_price_block_total_price_ww .a-offscreen',
    '.a-color-price',
  ];
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el?.textContent) {
      const m = el.textContent.match(/[\d,]+\.?\d*/);
      if (m) return parseFloat(m[0].replace(/,/g, ''));
    }
  }
  return null;
}

function extractPriceFromRegex(html: string): number | null {
  const patterns = [
    /data-asin-price=["']?([\d.]+)/,
    /data-a-color="price"[^>]*>[\s\S]*?\$([\d,]+\.?\d{0,2})/,
    /"priceAmount"\s*:\s*"?([\d.]+)/,
    /"currentPrice"\s*:\s*([\d.]+)/,
    /"current_retail"\s*:\s*([\d.]+)/,
    /"price"\s*:\s*"?\$?([\d,.]+)/,
    /\$\s*([\d,]+\.\d{2})/,
  ];
  for (const pattern of patterns) {
    const m = html.match(pattern);
    if (m) {
      const val = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(val) && val > 0 && val < 1000000) return val;
    }
  }
  return null;
}

function parsePrice(html: string, doc: Document): number | null {
  const jsonLdPrice = extractPriceFromJsonLd(html);
  if (jsonLdPrice) return jsonLdPrice;

  const metaPrice = extractPriceFromMeta(doc);
  if (metaPrice) return metaPrice;

  const selectorPrice = extractPriceFromSelectors(doc);
  if (selectorPrice) return selectorPrice;

  return extractPriceFromRegex(html);
}

// --------------- Walmart helpers ---------------

export function isWalmartUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /^(www\.)?walmart\.(com|ca)$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

function extractWalmartProductId(url: string): string | null {
  const match = url.match(/\/ip\/(?:[^/]+\/)?(\d{5,15})(?:[?#]|$)/);
  return match ? match[1] : null;
}

function cleanWalmartUrl(url: string): string {
  const productId = extractWalmartProductId(url);
  if (!productId) return url;
  try {
    const parsed = new URL(url);
    return `https://${parsed.hostname}/ip/${productId}`;
  } catch {
    return url;
  }
}

// --------------- ASIN helpers ---------------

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

function cleanAmazonUrl(url: string): string {
  const asin = extractAsin(url);
  if (!asin) return url;
  try {
    const parsed = new URL(url);
    return `https://${parsed.hostname}/dp/${asin}`;
  } catch {
    return url;
  }
}

// --------------- Amazon product parsing ---------------

function parseAmazonProduct(html: string, url: string): ProductData {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const asin = extractAsin(url);

  // Name extraction
  const parsedName =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('#productTitle')?.textContent?.trim() ||
    doc.querySelector('title')?.textContent?.trim();

  let name = 'Amazon Product';
  if (parsedName && parsedName !== '' && !parsedName.includes('Robot Check')) {
    name = parsedName;
  }

  // Image extraction
  let imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    doc.querySelector('#landingImage')?.getAttribute('src') ||
    doc.querySelector('#imgBlkFront')?.getAttribute('src') ||
    null;

  // Fallback to ASIN-based image
  if (!imageUrl && asin) {
    imageUrl = `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_SX300_.jpg`;
  }

  // Price extraction
  const price = parsePrice(html, doc);

  return { name, price, imageUrl, sourceUrl: cleanAmazonUrl(url) };
}

// --------------- Walmart product parsing ---------------

function extractWalmartPrice(html: string, doc: Document): number | null {
  // JSON-LD first (Walmart has good structured data)
  const jsonLdPrice = extractPriceFromJsonLd(html);
  if (jsonLdPrice) return jsonLdPrice;

  // Meta tags
  const metaPrice = extractPriceFromMeta(doc);
  if (metaPrice) return metaPrice;

  // Walmart-specific selectors
  const walmartSelectors = [
    '[itemprop="price"]',
    '[data-testid="price-wrap"] [data-automation="buybox-price"]',
    'span[data-testid="price-value"]',
    '.prod-PriceHero .Price-group',
    '.price-characteristic',
  ];
  for (const sel of walmartSelectors) {
    const el = doc.querySelector(sel);
    if (el?.textContent) {
      const m = el.textContent.match(/[\d,]+\.?\d*/);
      if (m) {
        const val = parseFloat(m[0].replace(/,/g, ''));
        if (!isNaN(val) && val > 0) return val;
      }
    }
    // Check content attribute for itemprop
    if (el) {
      const content = el.getAttribute('content');
      if (content) {
        const val = parseFloat(content);
        if (!isNaN(val) && val > 0) return val;
      }
    }
  }

  // Regex fallback for Walmart's JS data
  const regexPatterns = [
    /"currentPrice"\s*:\s*([\d.]+)/,
    /"price"\s*:\s*([\d.]+)/,
    /"salePrice"\s*:\s*([\d.]+)/,
  ];
  for (const pattern of regexPatterns) {
    const m = html.match(pattern);
    if (m) {
      const val = parseFloat(m[1]);
      if (!isNaN(val) && val > 0 && val < 1000000) return val;
    }
  }

  return null;
}

function parseWalmartProduct(html: string, url: string): ProductData {
  const dom = new JSDOM(html);
  const doc = dom.window.document;

  const name =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('[data-testid="product-title"]')?.textContent?.trim() ||
    doc.querySelector('h1.prod-ProductTitle')?.textContent?.trim() ||
    doc.querySelector('h1[itemprop="name"]')?.textContent?.trim() ||
    doc.querySelector('title')?.textContent?.trim() ||
    'Walmart Product';

  const imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
    null;

  const price = extractWalmartPrice(html, doc);

  return { name, price, imageUrl, sourceUrl: cleanWalmartUrl(url) };
}

// --------------- Generic product parsing ---------------

function parseGenericProduct(html: string, url: string): ProductData {
  const dom = new JSDOM(html);
  const doc = dom.window.document;

  const name =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content') ||
    doc.querySelector('title')?.textContent?.trim() ||
    'Product';

  const imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
    null;

  const price = parsePrice(html, doc);

  return { name, price, imageUrl, sourceUrl: url };
}

// --------------- Main entry point ---------------

export async function scrapeProduct(url: string): Promise<ProductData | null> {
  const html = await fetchPageWithRetry(url);
  if (!html) return null;

  if (isAmazonUrl(url)) {
    return parseAmazonProduct(html, url);
  }

  if (isWalmartUrl(url)) {
    return parseWalmartProduct(html, url);
  }

  return parseGenericProduct(html, url);
}
