/**
 * Netlify Function: /api/product
 *
 * Resolves product URLs to name, price, image, and other metadata for 20 retailers.
 * Primary source for Amazon: Amazon Product Advertising API v5 (PA API).
 * Fallback for all retailers: shared retailer adapter HTML parsing.
 *
 * Environment variables (set in Netlify dashboard or .env for local dev):
 *   AMAZON_PAAPI_ACCESS_KEY  – PA API access key
 *   AMAZON_PAAPI_SECRET_KEY  – PA API secret key
 *   AMAZON_PAAPI_PARTNER_TAG – Associates tag (e.g. "yourtag-20")
 *   AMAZON_PAAPI_REGION      – AWS region (default: "us-east-1")
 *   AMAZON_PAAPI_HOST        – PA API host (default: "webservices.amazon.com")
 */

import crypto from 'node:crypto';
import {
  parseProductFromHtml,
  ParsedProduct,
  detectRetailer,
  isBlockedPage,
} from '../../server/retailer-adapters.js';

// --------------- Types ---------------

export type ErrorCode =
  | 'PAAPI_NOT_CONFIGURED'
  | 'PAAPI_FORBIDDEN'
  | 'ASIN_NOT_FOUND'
  | 'UPSTREAM_BLOCKED';

export interface ProductResult extends ParsedProduct {
  // Backward-compat aliases
  name: string;
  imageUrl: string | null;
  sourceUrl: string;
  errorCode?: ErrorCode;
}

// --------------- In-memory cache ---------------

interface CacheEntry {
  data: ProductResult;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function getCached(key: string): ProductResult | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: ProductResult): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// --------------- Amazon URL helpers ---------------

const AMAZON_HOST_RE =
  /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)$/i;

function isAmazonHost(hostname: string): boolean {
  return AMAZON_HOST_RE.test(hostname);
}

function isAcoHost(hostname: string): boolean {
  return hostname === 'a.co';
}

function extractAsin(url: string): string | null {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /\/ASIN\/([A-Z0-9]{10})/i,
  ];
  for (const pat of patterns) {
    const m = url.match(pat);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

function asinCdnImage(asin: string): string {
  return `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_SX300_.jpg`;
}

function canonicalAmazonUrl(hostname: string, asin: string): string {
  return `https://${hostname}/dp/${asin}`;
}

// --------------- PA API config ---------------

interface PaapiConfig {
  accessKey: string;
  secretKey: string;
  partnerTag: string;
  region: string;
  host: string;
}

function getPaapiConfig(): PaapiConfig | null {
  const accessKey = process.env.AMAZON_PAAPI_ACCESS_KEY;
  const secretKey = process.env.AMAZON_PAAPI_SECRET_KEY;
  const partnerTag = process.env.AMAZON_PAAPI_PARTNER_TAG;
  if (!accessKey || !secretKey || !partnerTag) return null;
  return {
    accessKey,
    secretKey,
    partnerTag,
    region: process.env.AMAZON_PAAPI_REGION || 'us-east-1',
    host: process.env.AMAZON_PAAPI_HOST || 'webservices.amazon.com',
  };
}

// --------------- AWS Signature v4 ---------------

function hmacSha256(key: Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function buildPaapiHeaders(
  payload: string,
  config: PaapiConfig
): Record<string, string> {
  const PAAPI_ENDPOINT = '/paapi5/getitems';
  const PAAPI_SERVICE = 'ProductAdvertisingAPI';

  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dateStamp = amzDate.slice(0, 8);

  const headers: Record<string, string> = {
    'content-encoding': 'amz-1.0',
    'content-type': 'application/json; charset=utf-8',
    'host': config.host,
    'x-amz-date': amzDate,
    'x-amz-target': 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.GetItems',
  };

  const signedHeaderKeys = Object.keys(headers).sort();
  const signedHeaders = signedHeaderKeys.join(';');
  const canonicalHeaders = signedHeaderKeys.map(k => `${k}:${headers[k]}\n`).join('');
  const payloadHash = sha256Hex(payload);

  const canonicalRequest = [
    'POST',
    PAAPI_ENDPOINT,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${config.region}/${PAAPI_SERVICE}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  let signingKey = hmacSha256(Buffer.from('AWS4' + config.secretKey), dateStamp);
  signingKey = hmacSha256(signingKey, config.region);
  signingKey = hmacSha256(signingKey, PAAPI_SERVICE);
  signingKey = hmacSha256(signingKey, 'aws4_request');

  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign)
    .digest('hex');

  headers['authorization'] = [
    `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${credentialScope}`,
    `SignedHeaders=${signedHeaders}`,
    `Signature=${signature}`,
  ].join(', ');

  return headers;
}

// --------------- PA API fetch ---------------

interface PaapiResult {
  name: string;
  price: number | null;
  imageUrl: string | null;
}

type PaapiError = { errorCode: 'PAAPI_FORBIDDEN' | 'UPSTREAM_BLOCKED' };

async function fetchFromPaapi(
  asin: string,
  config: PaapiConfig
): Promise<PaapiResult | PaapiError> {
  const PAAPI_ENDPOINT = '/paapi5/getitems';

  const payload = JSON.stringify({
    ItemIds: [asin],
    Resources: [
      'ItemInfo.Title',
      'Images.Primary.Large',
      'Offers.Listings.Price',
      'Offers.Summaries.LowestPrice',
    ],
    PartnerTag: config.partnerTag,
    PartnerType: 'Associates',
    Marketplace: 'www.amazon.com',
  });

  const headers = buildPaapiHeaders(payload, config);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`https://${config.host}${PAAPI_ENDPOINT}`, {
      method: 'POST',
      headers,
      body: payload,
      signal: controller.signal,
    });

    if (res.status === 403) return { errorCode: 'PAAPI_FORBIDDEN' };
    if (!res.ok) {
      console.error(`PA API error: ${res.status} ${res.statusText}`);
      return { errorCode: 'UPSTREAM_BLOCKED' };
    }

    const data = await res.json();
    const item = data?.ItemsResult?.Items?.[0];
    if (!item) return { errorCode: 'UPSTREAM_BLOCKED' };

    const name: string = item.ItemInfo?.Title?.DisplayValue || 'Unknown product';

    let price: number | null = null;
    const listing = item.Offers?.Listings?.[0];
    if (listing?.Price?.Amount != null) {
      price = listing.Price.Amount;
    } else {
      const summary = item.Offers?.Summaries?.[0];
      if (summary?.LowestPrice?.Amount != null) {
        price = summary.LowestPrice.Amount;
      }
    }

    const imageUrl: string | null = item.Images?.Primary?.Large?.URL ?? null;
    return { name, price, imageUrl };
  } catch (err) {
    console.error('PA API request failed:', err instanceof Error ? err.message : err);
    return { errorCode: 'UPSTREAM_BLOCKED' };
  } finally {
    clearTimeout(timeout);
  }
}

// --------------- a.co redirect resolution ---------------

async function resolveAcoUrl(shortUrl: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const res = await fetch(shortUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NotBought/1.0)' },
      });
      return res.url || shortUrl;
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return shortUrl;
  }
}

// --------------- Generic HTML fetch ---------------

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:136.0) Gecko/20100101 Firefox/136.0',
];

async function fetchHtml(url: string, timeoutMs = 10_000): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
        'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const text = await res.text();
    // Reject bot-detection / challenge pages (shared detection with server/scraper.ts)
    if (isBlockedPage(text)) return null;
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// --------------- Headless browser fallback ---------------

type BrowserType = Awaited<ReturnType<typeof import('puppeteer-core').launch>>;
let browserInstance: BrowserType | null = null;

async function fetchHtmlWithBrowser(url: string, timeoutMs = 8_000): Promise<string | null> {
  try {
    const chromium = await import('@sparticuz/chromium');
    const puppeteer = await import('puppeteer-core');

    if (!browserInstance || !browserInstance.connected) {
      browserInstance = await puppeteer.default.launch({
        args: chromium.default.args,
        defaultViewport: chromium.default.defaultViewport,
        executablePath: await chromium.default.executablePath(),
        headless: 'shell',
      });
    }

    const page = await browserInstance.newPage();
    try {
      await page.setUserAgent(USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });

      // Wait briefly for JS to render product structured data
      await page.waitForFunction(
        () => {
          const jsonLd = document.querySelector('script[type="application/ld+json"]');
          const ogTitle = document.querySelector('meta[property="og:title"]');
          return !!(jsonLd || ogTitle);
        },
        { timeout: 3000 }
      ).catch(() => {}); // OK if neither appears — we'll parse whatever we have

      const html = await page.content();
      if (isBlockedPage(html)) return null;
      return html.length > 500 ? html : null;
    } finally {
      await page.close().catch(() => {});
    }
  } catch {
    return null;
  }
}

// --------------- Helpers (local, for Amazon HTML fallback) ---------------

function parsePriceNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/[,\s]/g, '');
  const matched = normalized.match(/\d+(?:\.\d+)?/);
  if (!matched) return null;
  const parsed = Number.parseFloat(matched[0]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractMetaContent(html: string, property: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    'i'
  );
  return (html.match(re) || html.match(re2))?.[1]?.trim() || null;
}

function extractTitleTag(html: string): string | null {
  return html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() || null;
}

function extractAmazonPriceFromSelectors(html: string): number | null {
  const patterns = [
    /id=["']priceblock_ourprice["'][^>]*>\s*([^<]+)/i,
    /id=["']priceblock_dealprice["'][^>]*>\s*([^<]+)/i,
    /id=["']price_inside_buybox["'][^>]*>\s*([^<]+)/i,
    /class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([^<]+)/i,
    /"priceAmount"\s*:\s*"?([\d.,]+)/i,
    /"corePriceToPay"[\s\S]{0,200}"price"\s*:\s*"?([\d.,]+)/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    const price = parsePriceNumber(match?.[1]);
    if (price != null) return price;
  }
  return null;
}

function parseAmazonHtmlProduct(
  html: string,
  asin: string
): { name: string; price: number | null; imageUrl: string | null } {
  // Use the shared adapter's result and supplement with Amazon-specific selectors
  const parsed = parseProductFromHtml(html, `https://www.amazon.com/dp/${asin}`);

  let price = parsed.price;
  if (price == null) price = extractAmazonPriceFromSelectors(html);

  const name =
    parsed.title !== 'Product'
      ? parsed.title
      : extractMetaContent(html, 'og:title') ||
        html.match(/id=["']productTitle["'][^>]*>\s*([^<]+?)\s*<\//i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        'Unknown product';

  const imageUrl = parsed.image || asinCdnImage(asin);

  return { name, price, imageUrl };
}

async function fetchAmazonProductHtml(
  url: string,
  asin: string
): Promise<{ name: string; price: number | null; imageUrl: string | null } | null> {
  try {
    let html = await fetchHtml(url);
    if (!html) {
      html = await fetchHtmlWithBrowser(url);
    }
    if (!html) return null;
    return parseAmazonHtmlProduct(html, asin);
  } catch {
    return null;
  }
}

// --------------- Assemble ProductResult ---------------

function toProductResult(
  parsed: ParsedProduct,
  errorCode?: ErrorCode
): ProductResult {
  return {
    ...parsed,
    name: parsed.title,
    imageUrl: parsed.image,
    sourceUrl: parsed.canonicalUrl,
    ...(errorCode ? { errorCode } : {}),
  };
}

// --------------- Main handler ---------------

export const handler = async (event: {
  queryStringParameters?: Record<string, string> | null;
}) => {
  const rawUrl = event.queryStringParameters?.url;
  if (!rawUrl) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Missing url parameter' }),
    };
  }

  let url: string;
  try {
    url = new URL(rawUrl).toString();
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid URL' }),
    };
  }

  // Cache lookup
  const cached = getCached(url);
  if (cached) {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
      body: JSON.stringify(cached),
    };
  }

  let resolvedUrl = url;
  try {
    const parsed = new URL(url);
    if (isAcoHost(parsed.hostname)) {
      resolvedUrl = await resolveAcoUrl(url);
    }
  } catch { /* keep resolvedUrl = url */ }

  let result: ProductResult;

  try {
    const parsedUrl = new URL(resolvedUrl);

    if (isAmazonHost(parsedUrl.hostname)) {
      // --- Amazon path ---
      const asin = extractAsin(resolvedUrl);
      if (!asin) {
        result = toProductResult(
          {
            retailer: 'amazon',
            title: 'Unknown product',
            price: null,
            currency: 'USD',
            image: null,
            canonicalUrl: resolvedUrl,
            availability: null,
            salePrice: null,
            originalPrice: null,
          },
          'ASIN_NOT_FOUND'
        );
      } else {
        const cdnImage = asinCdnImage(asin);
        const canonical = canonicalAmazonUrl(parsedUrl.hostname, asin);
        const config = getPaapiConfig();

        if (!config) {
          const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
          result = toProductResult(
            {
              retailer: 'amazon',
              title: htmlFallback?.name || 'Unknown product',
              price: htmlFallback?.price ?? null,
              currency: 'USD',
              image: htmlFallback?.imageUrl || cdnImage,
              canonicalUrl: canonical,
              availability: null,
              salePrice: null,
              originalPrice: null,
            },
            'PAAPI_NOT_CONFIGURED'
          );
        } else {
          const paapiResult = await fetchFromPaapi(asin, config);
          if ('errorCode' in paapiResult) {
            if (
              paapiResult.errorCode === 'PAAPI_FORBIDDEN' ||
              paapiResult.errorCode === 'UPSTREAM_BLOCKED'
            ) {
              const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
              result = toProductResult(
                {
                  retailer: 'amazon',
                  title: htmlFallback?.name || 'Unknown product',
                  price: htmlFallback?.price ?? null,
                  currency: 'USD',
                  image: htmlFallback?.imageUrl || cdnImage,
                  canonicalUrl: canonical,
                  availability: null,
                  salePrice: null,
                  originalPrice: null,
                },
                paapiResult.errorCode
              );
            } else {
              result = toProductResult(
                {
                  retailer: 'amazon',
                  title: 'Unknown product',
                  price: null,
                  currency: 'USD',
                  image: cdnImage,
                  canonicalUrl: canonical,
                  availability: null,
                  salePrice: null,
                  originalPrice: null,
                },
                paapiResult.errorCode
              );
            }
          } else {
            // PA API succeeded
            if (paapiResult.price == null) {
              const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
              result = toProductResult({
                retailer: 'amazon',
                title: paapiResult.name || htmlFallback?.name || 'Unknown product',
                price: htmlFallback?.price ?? null,
                currency: 'USD',
                image: paapiResult.imageUrl || htmlFallback?.imageUrl || cdnImage,
                canonicalUrl: canonical,
                availability: null,
                salePrice: null,
                originalPrice: null,
              });
            } else {
              result = toProductResult({
                retailer: 'amazon',
                title: paapiResult.name,
                price: paapiResult.price,
                currency: 'USD',
                image: paapiResult.imageUrl || cdnImage,
                canonicalUrl: canonical,
                availability: null,
                salePrice: null,
                originalPrice: null,
              });
            }
          }
        }
      }
    } else {
      // --- All other retailers (including Walmart, eBay, Target, etc.) ---
      let html = await fetchHtml(resolvedUrl);
      // Fallback: try headless browser if plain fetch failed or was blocked
      if (!html) {
        html = await fetchHtmlWithBrowser(resolvedUrl);
      }
      if (!html) {
        const adapter = detectRetailer(resolvedUrl);
        result = toProductResult({
          retailer: adapter?.id || 'unknown',
          title: 'Product',
          price: null,
          currency: 'USD',
          image: null,
          canonicalUrl: resolvedUrl,
          availability: null,
          salePrice: null,
          originalPrice: null,
        }, 'UPSTREAM_BLOCKED');
      } else {
        const parsed = parseProductFromHtml(html, resolvedUrl);
        result = toProductResult(parsed);
      }
    }
  } catch {
    result = toProductResult({
      retailer: 'unknown',
      title: 'Product',
      price: null,
      currency: 'USD',
      image: null,
      canonicalUrl: resolvedUrl,
      availability: null,
      salePrice: null,
      originalPrice: null,
    });
  }

  setCached(url, result);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
    body: JSON.stringify(result),
  };
};
