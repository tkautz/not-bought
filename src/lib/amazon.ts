export interface AmazonProduct {
  name: string;
  price: number | null;
  imageUrl: string | null;
  asin: string;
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

export function isAmazonUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

function parsePrice(html: string): number | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  // Try meta tag first
  const priceMeta = doc.querySelector('meta[name="twitter:data1"]');
  if (priceMeta) {
    const match = priceMeta.getAttribute('content')?.match(/[\d,]+\.?\d*/);
    if (match) return parseFloat(match[0].replace(/,/g, ''));
  }

  // Try common price selectors
  const selectors = [
    '.a-price .a-offscreen',
    '#priceblock_ourprice',
    '#priceblock_dealprice',
    '.priceToPay .a-offscreen',
    '#price_inside_buybox',
    '.a-price-whole',
  ];

  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el?.textContent) {
      const match = el.textContent.match(/[\d,]+\.?\d*/);
      if (match) return parseFloat(match[0].replace(/,/g, ''));
    }
  }

  // Regex fallback on raw HTML
  const priceMatch = html.match(/\$\s*([\d,]+\.?\d{0,2})/);
  if (priceMatch) return parseFloat(priceMatch[1].replace(/,/g, ''));

  return null;
}

async function fetchWithProxy(url: string, proxyBase: string, signal: AbortSignal): Promise<string> {
  const proxyUrl = `${proxyBase}${encodeURIComponent(url)}`;
  const res = await fetch(proxyUrl, { signal });
  if (!res.ok) throw new Error(`Proxy returned ${res.status}`);
  return res.text();
}

export async function fetchAmazonProduct(url: string): Promise<AmazonProduct | null> {
  const asin = extractAsin(url);
  if (!asin) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const proxies = [
    'https://api.allorigins.win/raw?url=',
    'https://corsproxy.io/?url=',
  ];

  let html: string | null = null;

  try {
    for (const proxy of proxies) {
      try {
        html = await fetchWithProxy(url, proxy, controller.signal);
        break;
      } catch {
        continue;
      }
    }
  } finally {
    clearTimeout(timeout);
  }

  if (!html) return null;

  const doc = new DOMParser().parseFromString(html, 'text/html');

  const name =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.querySelector('#productTitle')?.textContent?.trim() ||
    doc.querySelector('title')?.textContent?.trim() ||
    'Amazon Product';

  const imageUrl =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    doc.querySelector('#landingImage')?.getAttribute('src') ||
    doc.querySelector('#imgBlkFront')?.getAttribute('src') ||
    null;

  const price = parsePrice(html);

  return { name, price, imageUrl, asin };
}
