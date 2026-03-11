export interface ProductInfo {
  name: string;
  price: number | null;
  imageUrl: string | null;
  sourceUrl: string;
  // Extended fields from the new parser
  retailer?: string;
  currency?: string;
  availability?: string | null;
  salePrice?: number | null;
  originalPrice?: number | null;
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
    return (
      /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)/i.test(parsed.hostname) ||
      parsed.hostname === 'a.co'
    );
  } catch {
    return false;
  }
}

export function isWalmartUrl(url: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    return /^(www\.)?walmart\.(com|ca)$/i.test(parsed.hostname);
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

export function extractWalmartProductId(url: string): string | null {
  // Walmart URLs: /ip/product-name/123456789 or /ip/123456789
  const match = url.match(/\/ip\/(?:[^/]+\/)?(\d{5,15})(?:[?#]|$)/);
  return match ? match[1] : null;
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

export function cleanWalmartUrl(url: string): string | null {
  const normalized = normalizeUrl(url);
  if (!isWalmartUrl(normalized)) return null;

  const productId = extractWalmartProductId(normalized);
  if (!productId) return null;

  try {
    const parsed = new URL(normalized);
    return `https://${parsed.hostname}/ip/${productId}`;
  } catch {
    return `https://www.walmart.com/ip/${productId}`;
  }
}

// --------------- Backend API fetch ---------------

async function fetchProductFromApi(url: string): Promise<ProductInfo | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(`/api/product?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    if (!data) return null;
    const hasAnyData = data.title || data.name || data.price != null || data.imageUrl || data.image;
    if (!hasAnyData) return null;

    return {
      // Prefer new field names, fall back to old ones for compatibility
      name: data.title || data.name || 'Product',
      price: data.price ?? null,
      imageUrl: data.image || data.imageUrl || null,
      sourceUrl: data.canonicalUrl || data.sourceUrl || url,
      retailer: data.retailer,
      currency: data.currency,
      availability: data.availability ?? null,
      salePrice: data.salePrice ?? null,
      originalPrice: data.originalPrice ?? null,
    };
  } catch {
    return null;
  }
}

// --------------- Amazon-specific ---------------

// Placeholder names that indicate the backend couldn't populate the field
const PLACEHOLDER_NAMES = new Set([
  'Amazon Product',
  'Product',
  'Unknown product',
  'Walmart Product',
  // Retailer names (appear as <title> on blocked/empty pages)
  'eBay',
  'Target',
  'Best Buy',
  'Walmart',
  'Walmart.com',
  "Sam's Club",
  'Costco',
  'Costco Wholesale',
  'Home Depot',
  'The Home Depot',
  "Lowe's",
  "Macy's",
  'Nike',
  'Nike.com',
  'Sephora',
  'Ulta',
  'Ulta Beauty',
  'Nordstrom',
  'Wayfair',
  'Chewy',
  'Etsy',
  'Shein',
  'SHEIN',
  'AliExpress',
  "Kohl's",
  'REI',
  'REI Co-op',
  // Anti-bot page titles
  'Robot Check',
  'Amazon CAPTCHA',
  'Sorry!',
  'Robot or human?',
  'Access Denied',
  'Pardon Our Interruption',
  'Just a moment...',
  'Attention Required',
  'Security Check',
]);

export { PLACEHOLDER_NAMES };

async function fetchAmazonProduct(url: string): Promise<ProductInfo | null> {
  const normalizedUrl = normalizeUrl(url);

  // a.co short links: ASIN can't be extracted client-side; go straight to API
  try {
    const parsed = new URL(normalizedUrl);
    if (parsed.hostname === 'a.co') {
      return fetchProductFromApi(normalizedUrl);
    }
  } catch { /* fall through */ }

  const asin = extractAsin(normalizedUrl);
  if (!asin) return null;

  const canonicalUrl = cleanAmazonUrl(normalizedUrl) || normalizedUrl;
  const fallbackImage = getAsinImageUrl(asin);

  // Try server-side lookup via our backend API
  const apiResult = await fetchProductFromApi(canonicalUrl);
  if (apiResult) {
    return {
      ...apiResult,
      imageUrl: apiResult.imageUrl || fallbackImage,
      sourceUrl: canonicalUrl,
    };
  }

  // Fallback: return what we can from the ASIN alone
  return { name: 'Unknown product', price: null, imageUrl: fallbackImage, sourceUrl: canonicalUrl };
}

// --------------- Walmart-specific ---------------

async function fetchWalmartProduct(url: string): Promise<ProductInfo | null> {
  const normalizedUrl = normalizeUrl(url);
  const canonicalUrl = cleanWalmartUrl(normalizedUrl) || normalizedUrl;

  const apiResult = await fetchProductFromApi(canonicalUrl);
  if (apiResult) {
    return { ...apiResult, sourceUrl: canonicalUrl };
  }

  return null;
}

// --------------- Main entry point ---------------

export async function fetchProductInfo(url: string): Promise<ProductInfo | null> {
  const normalizedUrl = normalizeUrl(url);

  // Amazon fast path (ASIN-specific handling + CDN image fallback)
  if (isAmazonUrl(normalizedUrl)) {
    return fetchAmazonProduct(normalizedUrl);
  }

  // Walmart path (URL canonicalization)
  if (isWalmartUrl(normalizedUrl)) {
    return fetchWalmartProduct(normalizedUrl);
  }

  // All other URLs: fetch via backend API (server-side scraping with retailer adapters)
  return fetchProductFromApi(normalizedUrl);
}
