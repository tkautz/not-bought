/**
 * Netlify Function: /api/product
 *
 * Resolves Amazon (and generic) product URLs to name, price, and image.
 * Primary source: Amazon Product Advertising API v5 (PA API).
 * Fallback: ASIN-CDN image with placeholder name when credentials are absent
 *           or Amazon blocks the request.
 *
 * Environment variables (set in Netlify dashboard or .env for local dev):
 *   AMAZON_PAAPI_ACCESS_KEY  – PA API access key
 *   AMAZON_PAAPI_SECRET_KEY  – PA API secret key
 *   AMAZON_PAAPI_PARTNER_TAG – Associates tag (e.g. "yourtag-20")
 *   AMAZON_PAAPI_REGION      – AWS region (default: "us-east-1")
 *   AMAZON_PAAPI_HOST        – PA API host (default: "webservices.amazon.com")
 */

import crypto from 'node:crypto';

// --------------- Types ---------------

export type ErrorCode =
  | 'PAAPI_NOT_CONFIGURED'
  | 'PAAPI_FORBIDDEN'
  | 'ASIN_NOT_FOUND'
  | 'UPSTREAM_BLOCKED';

export interface ProductResult {
  name: string;
  price: number | null;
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

// --------------- Walmart URL helpers ---------------

const WALMART_HOST_RE = /^(www\.)?walmart\.(com|ca)$/i;

function isWalmartHost(hostname: string): boolean {
  return WALMART_HOST_RE.test(hostname);
}

function extractWalmartProductId(url: string): string | null {
  const match = url.match(/\/ip\/(?:[^/]+\/)?(\d{5,15})(?:[?#]|$)/);
  return match ? match[1] : null;
}

function canonicalWalmartUrl(hostname: string, productId: string): string {
  return `https://${hostname}/ip/${productId}`;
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

interface HtmlAmazonResult {
  name: string;
  price: number | null;
  imageUrl: string | null;
}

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

// --------------- Amazon HTML fallback ---------------

function parsePriceNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/[,\s]/g, '');
  const matched = normalized.match(/\d+(?:\.\d+)?/);
  if (!matched) return null;
  const parsed = Number.parseFloat(matched[0]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractAmazonPriceFromJsonLd(html: string): number | null {
  const jsonLdRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
          ? parsed['@graph']
          : [parsed];

      for (const item of items) {
        if (!item || (item['@type'] !== 'Product' && item['@type'] !== 'AggregateOffer')) continue;

        const offers = item.offers ?? item;
        const offerList = Array.isArray(offers) ? offers : [offers];

        for (const offer of offerList) {
          const price =
            parsePriceNumber(offer?.price) ||
            parsePriceNumber(offer?.lowPrice) ||
            parsePriceNumber(offer?.highPrice);
          if (price != null) return price;
        }
      }
    } catch {
      // Continue checking other script blocks
    }
  }

  return null;
}

function extractAmazonPriceFromSelectors(html: string): number | null {
  const patterns = [
    /id=["']priceblock_ourprice["'][^>]*>\s*([^<]+)/i,
    /id=["']priceblock_dealprice["'][^>]*>\s*([^<]+)/i,
    /id=["']price_inside_buybox["'][^>]*>\s*([^<]+)/i,
    /class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([^<]+)/i,
    /"priceAmount"\s*:\s*"?([\d.,]+)/i,
    /"corePriceToPay"[\s\S]*?"price"\s*:\s*"?([\d.,]+)/i,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    const price = parsePriceNumber(match?.[1]);
    if (price != null) return price;
  }

  return null;
}

function parseAmazonHtmlProduct(html: string, asin: string): HtmlAmazonResult {
  const name =
    extractMetaContent(html, 'og:title') ||
    html.match(/id=["']productTitle["'][^>]*>\s*([^<]+?)\s*<\//i)?.[1]?.trim() ||
    extractTitleTag(html) ||
    'Unknown product';

  const imageUrl =
    extractMetaContent(html, 'og:image') ||
    html.match(/id=["']landingImage["'][^>]+src=["']([^"']+)["']/i)?.[1] ||
    html.match(/id=["']imgBlkFront["'][^>]+src=["']([^"']+)["']/i)?.[1] ||
    null;

  const price =
    extractAmazonPriceFromJsonLd(html) ||
    parsePriceNumber(extractMetaContent(html, 'og:price:amount')) ||
    parsePriceNumber(extractMetaContent(html, 'product:price:amount')) ||
    extractAmazonPriceFromSelectors(html);

  return {
    name,
    price,
    imageUrl: imageUrl || asinCdnImage(asin),
  };
}

async function fetchAmazonProductHtml(url: string, asin: string): Promise<HtmlAmazonResult | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let html = '';

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
      });
      if (res.ok) html = await res.text();
    } finally {
      clearTimeout(timeout);
    }

    if (!html) return null;
    return parseAmazonHtmlProduct(html, asin);
  } catch {
    return null;
  }
}

// --------------- a.co redirect resolution ---------------

async function resolveAcoUrl(shortUrl: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      // Use HEAD to follow redirects cheaply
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

// --------------- Generic URL (non-Amazon) ---------------

async function fetchGenericProduct(
  url: string
): Promise<{ name: string; price: number | null; imageUrl: string | null }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let html = '';
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
      });
      if (res.ok) html = await res.text();
    } finally {
      clearTimeout(timeout);
    }

    if (!html) return { name: 'Product', price: null, imageUrl: null };

    const name =
      extractMetaContent(html, 'og:title') ||
      extractMetaContent(html, 'twitter:title') ||
      extractTitleTag(html) ||
      'Product';

    const imageUrl =
      extractMetaContent(html, 'og:image') ||
      extractMetaContent(html, 'twitter:image') ||
      null;

    const priceStr =
      extractMetaContent(html, 'og:price:amount') ||
      extractMetaContent(html, 'product:price:amount') ||
      null;
    const price = priceStr ? parseFloat(priceStr.replace(/,/g, '')) || null : null;

    return { name, price, imageUrl };
  } catch {
    return { name: 'Product', price: null, imageUrl: null };
  }
}

// --------------- Walmart HTML parsing ---------------

function extractWalmartPrice(html: string): number | null {
  // JSON-LD first (Walmart has good structured data)
  const jsonLdPrice = extractAmazonPriceFromJsonLd(html); // reuse - works for any JSON-LD
  if (jsonLdPrice != null) return jsonLdPrice;

  // Meta tags
  const metaPrice =
    parsePriceNumber(extractMetaContent(html, 'og:price:amount')) ||
    parsePriceNumber(extractMetaContent(html, 'product:price:amount'));
  if (metaPrice != null) return metaPrice;

  // Walmart-specific patterns in HTML/JS
  const patterns = [
    /itemprop=["']price["'][^>]*content=["']([\d.,]+)["']/i,
    /content=["']([\d.,]+)["'][^>]*itemprop=["']price["']/i,
    /"currentPrice"\s*:\s*([\d.]+)/,
    /"salePrice"\s*:\s*([\d.]+)/,
    /"price"\s*:\s*([\d.]+)/,
  ];

  for (const pattern of patterns) {
    const m = html.match(pattern);
    const price = parsePriceNumber(m?.[1]);
    if (price != null) return price;
  }

  return null;
}

function parseWalmartHtmlProduct(
  html: string,
  url: string,
  hostname: string,
  productId: string | null
): { name: string; price: number | null; imageUrl: string | null } {
  const name =
    extractMetaContent(html, 'og:title') ||
    extractMetaContent(html, 'twitter:title') ||
    extractTitleTag(html) ||
    'Walmart Product';

  const imageUrl =
    extractMetaContent(html, 'og:image') ||
    extractMetaContent(html, 'twitter:image') ||
    null;

  const price = extractWalmartPrice(html);

  return { name, price, imageUrl };
}

async function fetchWalmartProduct(
  url: string,
  hostname: string,
  productId: string | null
): Promise<{ name: string; price: number | null; imageUrl: string | null }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let html = '';
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
      });
      if (res.ok) html = await res.text();
    } finally {
      clearTimeout(timeout);
    }

    if (!html) return { name: 'Walmart Product', price: null, imageUrl: null };
    return parseWalmartHtmlProduct(html, url, hostname, productId);
  } catch {
    return { name: 'Walmart Product', price: null, imageUrl: null };
  }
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

  // Cache lookup (before redirect resolution)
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

    // Follow a.co short links server-side
    if (isAcoHost(parsed.hostname)) {
      resolvedUrl = await resolveAcoUrl(url);
    }
  } catch {
    /* keep resolvedUrl = url */
  }

  let result: ProductResult;

  try {
    const parsed = new URL(resolvedUrl);

    if (isAmazonHost(parsed.hostname)) {
      // --- Amazon path ---
      const asin = extractAsin(resolvedUrl);
      if (!asin) {
        result = {
          name: 'Unknown product',
          price: null,
          imageUrl: null,
          sourceUrl: resolvedUrl,
          errorCode: 'ASIN_NOT_FOUND',
        };
      } else {
        const cdnImage = asinCdnImage(asin);
        const canonical = canonicalAmazonUrl(parsed.hostname, asin);
        const config = getPaapiConfig();

        if (!config) {
          const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
          if (htmlFallback?.price != null) {
            result = {
              name: htmlFallback.name,
              price: htmlFallback.price,
              imageUrl: htmlFallback.imageUrl || cdnImage,
              sourceUrl: canonical,
              errorCode: 'PAAPI_NOT_CONFIGURED',
            };
          } else {
            result = {
              name: htmlFallback?.name || 'Unknown product',
              price: null,
              imageUrl: htmlFallback?.imageUrl || cdnImage,
              sourceUrl: canonical,
              errorCode: 'PAAPI_NOT_CONFIGURED',
            };
          }
        } else {
          const paapiResult = await fetchFromPaapi(asin, config);
          if ('errorCode' in paapiResult) {
            if (
              paapiResult.errorCode === 'PAAPI_FORBIDDEN' ||
              paapiResult.errorCode === 'UPSTREAM_BLOCKED'
            ) {
              const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
              result = {
                name: htmlFallback?.name || 'Unknown product',
                price: htmlFallback?.price ?? null,
                imageUrl: htmlFallback?.imageUrl || cdnImage,
                sourceUrl: canonical,
                errorCode: paapiResult.errorCode,
              };
            } else {
              result = {
                name: 'Unknown product',
                price: null,
                imageUrl: cdnImage,
                sourceUrl: canonical,
                errorCode: paapiResult.errorCode,
              };
            }
          } else {
            if (paapiResult.price == null) {
              const htmlFallback = await fetchAmazonProductHtml(canonical, asin);
              if (htmlFallback?.price != null) {
                result = {
                  name: paapiResult.name || htmlFallback.name,
                  price: htmlFallback.price,
                  imageUrl: paapiResult.imageUrl || htmlFallback.imageUrl || cdnImage,
                  sourceUrl: canonical,
                };
              } else {
                result = {
                  name: paapiResult.name,
                  price: null,
                  imageUrl: paapiResult.imageUrl || htmlFallback?.imageUrl || cdnImage,
                  sourceUrl: canonical,
                };
              }
            } else {
              result = {
                name: paapiResult.name,
                price: paapiResult.price,
                imageUrl: paapiResult.imageUrl || cdnImage,
                sourceUrl: canonical,
              };
            }
          }
        }
      }
    } else if (isWalmartHost(parsed.hostname)) {
      // --- Walmart path ---
      const productId = extractWalmartProductId(resolvedUrl);
      const canonical = productId
        ? canonicalWalmartUrl(parsed.hostname, productId)
        : resolvedUrl;
      const walmart = await fetchWalmartProduct(canonical, parsed.hostname, productId);
      result = { ...walmart, sourceUrl: canonical };
    } else {
      // --- Generic URL path ---
      const generic = await fetchGenericProduct(resolvedUrl);
      result = { ...generic, sourceUrl: resolvedUrl };
    }
  } catch {
    result = {
      name: 'Product',
      price: null,
      imageUrl: null,
      sourceUrl: resolvedUrl,
    };
  }

  setCached(url, result);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
    body: JSON.stringify(result),
  };
};
