export interface ProductInfo {
  name: string;
  price: number | null;
  imageUrl: string | null;
  sourceUrl: string;
  camelCamelCamelUrl?: string;
  priceHistoryChartUrl?: string;
}

// --------------- URL helpers ---------------

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return 'https://' + trimmed;
  }
  return trimmed;
}

export function isProductUrl(url: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function isAmazonUrl(url: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    return /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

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

export function getAsinImageUrl(asin: string): string {
  return `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_SX300_.jpg`;
}

export function cleanAmazonUrl(url: string): string | null {
  const normalized = normalizeUrl(url);
  if (!isAmazonUrl(normalized)) return null;

  const asin = extractAsin(normalized);
  if (!asin) return null;

  try {
    const parsed = new URL(normalized);
    return `https://${parsed.hostname}/dp/${asin}`;
  } catch {
    return `https://www.amazon.com/dp/${asin}`;
  }
}

// --------------- CamelCamelCamel helpers ---------------

export function getCamelCamelCamelUrl(asin: string): string {
  return `https://camelcamelcamel.com/product/${asin}`;
}

export function getCamelPriceHistoryChartUrl(
  asin: string,
  options?: { width?: number; height?: number }
): string {
  const w = options?.width ?? 725;
  const h = options?.height ?? 440;
  return `https://charts.camelcamelcamel.com/us/${asin}/amazon.png?force=1&zero=0&w=${w}&h=${h}&desired=false&legend=1&ilt=1&tp=all&fo=0`;
}

function parseCamelCamelCamelHtml(html: string): {
  name: string | null;
  price: number | null;
  imageUrl: string | null;
} {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  const name = ogTitle
    ? ogTitle.replace(/\s*\|.*$/, '').replace(/\s*-\s*camelcamelcamel.*$/i, '').trim()
    : doc.querySelector('title')?.textContent?.trim() || null;

  let price: number | null = extractPriceFromJsonLd(html);
  if (!price) {
    const m = html.match(/\$\s*([\d,]+\.\d{2})/);
    if (m) {
      const val = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(val) && val > 0 && val < 1000000) price = val;
    }
  }

  const imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null;

  return { name, price, imageUrl };
}

async function fetchFromCamelCamelCamel(asin: string): Promise<{
  name: string | null;
  price: number | null;
  imageUrl: string | null;
} | null> {
  const cccUrl = getCamelCamelCamelUrl(asin);
  const html = await fetchHtmlViaProxy(cccUrl);
  if (!html) return null;
  if (html.includes('Product Not Found') || html.length < 500) return null;
  return parseCamelCamelCamelHtml(html);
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
          // Check offerCount / AggregateOffer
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
    /\$\s*([\d,]+\.?\d{0,2})/,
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

function parsePrice(html: string): number | null {
  // 1. JSON-LD structured data (most reliable through proxies)
  const jsonLdPrice = extractPriceFromJsonLd(html);
  if (jsonLdPrice) return jsonLdPrice;

  const doc = new DOMParser().parseFromString(html, 'text/html');

  // 2. Meta tags
  const metaPrice = extractPriceFromMeta(doc);
  if (metaPrice) return metaPrice;

  // 3. CSS selectors
  const selectorPrice = extractPriceFromSelectors(doc);
  if (selectorPrice) return selectorPrice;

  // 4. Regex on raw HTML
  return extractPriceFromRegex(html);
}

// --------------- Site-specific extractors ---------------

interface SiteExtractor {
  match: (hostname: string) => boolean;
  extractPrice: (html: string, doc: Document) => number | null;
  extractName: (html: string, doc: Document) => string | null;
  extractImage: (html: string, doc: Document) => string | null;
}

const siteExtractors: SiteExtractor[] = [
  {
    // eBay
    match: (h) => /ebay\.(com|co\.uk|de|fr|ca|com\.au)/i.test(h),
    extractPrice: (html) => {
      const jsonLd = extractPriceFromJsonLd(html);
      if (jsonLd) return jsonLd;
      const m = html.match(/"price"\s*:\s*"?([\d.]+)/);
      return m ? parseFloat(m[1]) : null;
    },
    extractName: (_html, doc) =>
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      doc.querySelector('h1')?.textContent?.trim() || null,
    extractImage: (_html, doc) =>
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null,
  },
  {
    // Walmart
    match: (h) => /walmart\.com/i.test(h),
    extractPrice: (html) => {
      const jsonLd = extractPriceFromJsonLd(html);
      if (jsonLd) return jsonLd;
      const m = html.match(/"currentPrice"\s*:\s*([\d.]+)/);
      return m ? parseFloat(m[1]) : null;
    },
    extractName: (_html, doc) =>
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || null,
    extractImage: (_html, doc) =>
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null,
  },
  {
    // Target
    match: (h) => /target\.com/i.test(h),
    extractPrice: (html) => {
      const jsonLd = extractPriceFromJsonLd(html);
      if (jsonLd) return jsonLd;
      const m = html.match(/"current_retail"\s*:\s*([\d.]+)/);
      return m ? parseFloat(m[1]) : null;
    },
    extractName: (_html, doc) =>
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || null,
    extractImage: (_html, doc) =>
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null,
  },
  {
    // Best Buy
    match: (h) => /bestbuy\.com/i.test(h),
    extractPrice: (html) => {
      const jsonLd = extractPriceFromJsonLd(html);
      if (jsonLd) return jsonLd;
      const m = html.match(/"currentPrice"\s*:\s*([\d.]+)/);
      return m ? parseFloat(m[1]) : null;
    },
    extractName: (_html, doc) =>
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || null,
    extractImage: (_html, doc) =>
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null,
  },
];

// --------------- Fetch helpers ---------------

async function fetchWithProxy(url: string, proxyBase: string, signal: AbortSignal): Promise<string> {
  const proxyUrl = `${proxyBase}${encodeURIComponent(url)}`;
  const res = await fetch(proxyUrl, { signal });
  if (!res.ok) throw new Error(`Proxy returned ${res.status}`);
  return res.text();
}

const PROXIES = [
  'https://api.allorigins.win/raw?url=',
  'https://corsproxy.io/?url=',
];

async function fetchHtmlViaProxy(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    for (const proxy of PROXIES) {
      try {
        return await fetchWithProxy(url, proxy, controller.signal);
      } catch { continue; }
    }
  } finally {
    clearTimeout(timeout);
  }
  return null;
}

// --------------- Generic extraction ---------------

function parseProductFromHtml(html: string): { name: string | null; price: number | null; imageUrl: string | null } {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const name =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content') ||
    doc.querySelector('title')?.textContent?.trim() ||
    null;

  const imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
    null;

  const price = parsePrice(html);

  return { name, price, imageUrl };
}

// --------------- Amazon-specific ---------------

async function fetchAmazonProduct(url: string): Promise<ProductInfo | null> {
  const normalizedUrl = normalizeUrl(url);
  const asin = extractAsin(normalizedUrl);
  if (!asin) return null;

  const canonicalUrl = cleanAmazonUrl(normalizedUrl) || normalizedUrl;
  const fallbackImage = getAsinImageUrl(asin);

  // Always compute CCC URLs from the ASIN
  const camelCamelCamelUrl = getCamelCamelCamelUrl(asin);
  const priceHistoryChartUrl = getCamelPriceHistoryChartUrl(asin);

  let name = 'Amazon Product';
  let price: number | null = null;
  let imageUrl: string | null = null;

  // Strategy 1: Try Amazon directly
  const html = await fetchHtmlViaProxy(canonicalUrl);
  if (html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const parsedName =
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      doc.querySelector('#productTitle')?.textContent?.trim() ||
      doc.querySelector('title')?.textContent?.trim();

    if (parsedName && parsedName !== '' && !parsedName.includes('Robot Check')) {
      name = parsedName;
    }

    imageUrl =
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
      doc.querySelector('#landingImage')?.getAttribute('src') ||
      doc.querySelector('#imgBlkFront')?.getAttribute('src') ||
      null;

    price = parsePrice(html);
  }

  // Strategy 2: If Amazon scrape was incomplete, fall back to CamelCamelCamel
  const needsName = name === 'Amazon Product';
  const needsPrice = price === null;
  if (needsName || needsPrice) {
    const cccData = await fetchFromCamelCamelCamel(asin);
    if (cccData) {
      if (needsName && cccData.name) name = cccData.name;
      if (needsPrice && cccData.price) price = cccData.price;
      if (!imageUrl && cccData.imageUrl) imageUrl = cccData.imageUrl;
    }
  }

  if (!imageUrl) {
    imageUrl = fallbackImage;
  }

  return { name, price, imageUrl, sourceUrl: canonicalUrl, camelCamelCamelUrl, priceHistoryChartUrl };
}

// --------------- Main entry point ---------------

export async function fetchProductInfo(url: string): Promise<ProductInfo | null> {
  const normalizedUrl = normalizeUrl(url);

  // Amazon fast path
  if (isAmazonUrl(normalizedUrl)) {
    return fetchAmazonProduct(normalizedUrl);
  }

  // Generic path
  const html = await fetchHtmlViaProxy(normalizedUrl);
  if (!html) return null;

  let hostname = '';
  try {
    hostname = new URL(normalizedUrl).hostname;
  } catch { /* ignore */ }

  // Try site-specific extractor
  const extractor = siteExtractors.find(e => e.match(hostname));
  if (extractor) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const name = extractor.extractName(html, doc) || 'Product';
    const price = extractor.extractPrice(html, doc);
    const imageUrl = extractor.extractImage(html, doc);
    return { name, price, imageUrl, sourceUrl: normalizedUrl };
  }

  // Generic extraction
  const result = parseProductFromHtml(html);
  return {
    name: result.name || 'Product',
    price: result.price,
    imageUrl: result.imageUrl,
    sourceUrl: normalizedUrl,
  };
}
