/**
 * Retailer adapter registry for product URL parsing.
 *
 * Shared by both the Express dev server (server/scraper.ts) and the
 * Netlify production function (netlify/functions/product.ts).
 *
 * Uses regex-based HTML parsing only — no JSDOM — so this module is
 * safe to import inside Netlify's esbuild bundle.
 *
 * Fallback chain per request:
 *   1. JSON-LD Product schema
 *   2. Open Graph / meta tags
 *   3. Retailer-specific HTML regex selectors
 *   4. Generic heuristics (title tag, dollar-amount regex)
 */

// --------------- Exported product type ---------------

export interface ParsedProduct {
  retailer: string;
  title: string;
  price: number | null;
  currency: string;
  image: string | null;
  canonicalUrl: string;
  availability: string | null;
  salePrice: number | null;
  originalPrice: number | null;
}

// --------------- Internal adapter interface ---------------

interface RetailerAdapter {
  id: string;
  label: string;
  hostname: RegExp;
  canonicalize(url: string, parsed: URL): string;
  parse(html: string, url: string): Partial<ParsedProduct>;
}

// --------------- Shared extraction helpers ---------------

export function parsePriceNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/[,\s$£€¥₩]/g, '');
  const matched = normalized.match(/\d+(?:\.\d+)?/);
  if (!matched) return null;
  const parsed = Number.parseFloat(matched[0]);
  return Number.isFinite(parsed) && parsed > 0 && parsed < 1_000_000 ? parsed : null;
}

export function extractMetaContent(html: string, property: string): string | null {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`, 'i');
  return (html.match(re1) || html.match(re2))?.[1]?.trim() || null;
}

export function extractTitleTag(html: string): string | null {
  return html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() || null;
}

function mapAvailability(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if (v.includes('instock') || v.includes('in_stock')) return 'In Stock';
  if (v.includes('outofstock') || v.includes('out_of_stock')) return 'Out of Stock';
  if (v.includes('limitedavailability') || v.includes('limited')) return 'Limited';
  if (v.includes('preorder') || v.includes('pre_order')) return 'Pre-Order';
  if (v.includes('discontinued')) return 'Discontinued';
  return null;
}

/** Extract JSON-LD Product schema and return all useful fields. */
export function extractJsonLd(html: string): Partial<ParsedProduct> {
  const jsonLdRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = jsonLdRe.exec(html)) !== null) {
    try {
      const raw = JSON.parse(match[1]);
      const items: unknown[] = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as Record<string, unknown>)['@graph'])
          ? (raw as Record<string, unknown>)['@graph'] as unknown[]
          : [raw];

      for (const item of items) {
        const obj = item as Record<string, unknown>;
        if (obj['@type'] !== 'Product') continue;

        const result: Partial<ParsedProduct> = {};

        // Title
        if (typeof obj.name === 'string' && obj.name) result.title = obj.name;

        // Image
        const imageField = obj.image;
        if (typeof imageField === 'string') {
          result.image = imageField;
        } else if (Array.isArray(imageField) && typeof imageField[0] === 'string') {
          result.image = imageField[0] as string;
        } else if (imageField && typeof imageField === 'object') {
          const imgObj = imageField as Record<string, unknown>;
          if (typeof imgObj.url === 'string') result.image = imgObj.url;
        }

        // Offers
        const offersField = obj.offers;
        if (offersField && typeof offersField === 'object') {
          const offerList: Record<string, unknown>[] = Array.isArray(offersField)
            ? offersField as Record<string, unknown>[]
            : [offersField as Record<string, unknown>];

          for (const offer of offerList) {
            // Currency
            if (typeof offer.priceCurrency === 'string' && !result.currency) {
              result.currency = offer.priceCurrency;
            }

            // Availability
            if (typeof offer.availability === 'string' && !result.availability) {
              result.availability = mapAvailability(offer.availability);
            }

            // Main price
            if (result.price == null) {
              const priceVal = offer.price ?? offer.lowPrice ?? offer.highPrice;
              const p = parsePriceNumber(String(priceVal ?? ''));
              if (p != null) result.price = p;
            }

            // Sale / original from priceSpecification
            const specs = offer.priceSpecification;
            if (Array.isArray(specs)) {
              for (const spec of specs as Record<string, unknown>[]) {
                const specType = String(spec.priceType ?? spec['@type'] ?? '').toLowerCase();
                const specPrice = parsePriceNumber(String(spec.price ?? ''));
                if (specPrice == null) continue;
                if (specType.includes('saleprice') || specType.includes('sale_price')) {
                  result.salePrice = specPrice;
                } else if (specType.includes('listprice') || specType.includes('originalprice') || specType.includes('rrp')) {
                  result.originalPrice = specPrice;
                }
              }
            }
          }
        }

        if (result.title || result.price != null || result.image) return result;
      }
    } catch { /* continue */ }
  }
  return {};
}

// Titles that indicate a bot-detection or error page rather than a real product
const BLOCKED_PAGE_TITLES = /^(robot check|amazon captcha|sorry!|access denied|page not found|403 forbidden|robot or human\??|pardon our interruption|attention required|just a moment\.{0,3}|security check|verify you are human)$/i;

// Body-level indicators of anti-bot / challenge pages
const BLOCKED_PAGE_INDICATORS: string[] = [
  'Robot or human?',
  'Robot Check',
  'Let us know you\'re not a robot',
  'Are you a robot?',
  'Are you human?',
  'Please verify you are a human',
  'Pardon Our Interruption',
  'cf-browser-verification',
  'px-captcha',
  'distil_r_blocked',
  'api-services-support@amazon.com',
];

/** Detect whether fetched HTML is an anti-bot / challenge page rather than product content. */
export function isBlockedPage(html: string): boolean {
  // Check body-level indicators
  for (const indicator of BLOCKED_PAGE_INDICATORS) {
    if (html.includes(indicator)) return true;
  }
  // Check <title> tag against known blocked-page titles
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch && BLOCKED_PAGE_TITLES.test(titleMatch[1].trim())) return true;
  return false;
}

/** Extract Open Graph and twitter card meta fields. */
export function extractOpenGraph(html: string): Partial<ParsedProduct> {
  const result: Partial<ParsedProduct> = {};
  const title = extractMetaContent(html, 'og:title') || extractMetaContent(html, 'twitter:title');
  if (title && !BLOCKED_PAGE_TITLES.test(title.trim())) result.title = title;

  const image = extractMetaContent(html, 'og:image') || extractMetaContent(html, 'twitter:image');
  if (image) result.image = image;

  const priceStr = extractMetaContent(html, 'og:price:amount') || extractMetaContent(html, 'product:price:amount');
  if (priceStr) {
    const p = parsePriceNumber(priceStr);
    if (p != null) result.price = p;
  }

  const currency = extractMetaContent(html, 'og:price:currency') || extractMetaContent(html, 'product:price:currency');
  if (currency) result.currency = currency;

  return result;
}

/** Strip common tracking/affiliate query params from a URL. */
export function stripTrackingParams(url: URL, keepParams: string[] = []): string {
  const TRACKING_PARAMS = new Set([
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
    'ref', 'ref_', 'tag', 'ascsubtag', 'affiliate_id',
    'pd_rd_r', 'pd_rd_w', 'pd_rd_wg', 'pf_rd_i', 'pf_rd_m', 'pf_rd_p',
    'pf_rd_r', 'pf_rd_s', 'pf_rd_t', '_encoding', 'sr', 'qid', 'keywords',
    'shareId', 'share', 'social_share', 'spLa', 'sprefix',
    'crid', 'dchild', 'linkCode', 'linkId', 'cv_ct_cx', 'cv_ct_pg',
    'gbraid', 'gclid', 'msclkid', 'fbclid', 'campaignid', 'adgroupid',
  ]);

  const clean = new URL(url.toString());
  for (const key of [...clean.searchParams.keys()]) {
    if (!keepParams.includes(key) && TRACKING_PARAMS.has(key)) {
      clean.searchParams.delete(key);
    }
  }
  clean.hash = '';
  return clean.toString();
}

// --------------- Retailer-specific extraction helpers ---------------

function extractAsin(url: string): string | null {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /\/ASIN\/([A-Z0-9]{10})/i,
  ];
  for (const pattern of patterns) {
    const m = url.match(pattern);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

function extractEbayItemId(url: string): string | null {
  const m = url.match(/\/itm\/(?:[^/?#]+\/)?(\d{10,14})(?:[/?#]|$)/);
  return m ? m[1] : null;
}

function extractWalmartProductId(url: string): string | null {
  const m = url.match(/\/ip\/(?:[^/]+\/)?(\d{5,15})(?:[?#]|$)/);
  return m ? m[1] : null;
}

function extractEtsyListingId(url: string): string | null {
  const m = url.match(/\/listing\/(\d+)/);
  return m ? m[1] : null;
}

function extractAliExpressItemId(url: string): string | null {
  const m = url.match(/\/item\/(\d+)(?:\.html)?/);
  return m ? m[1] : null;
}

/** Multi-pattern price extractor for retailer-specific HTML */
function extractPriceFromPatterns(html: string, patterns: RegExp[]): number | null {
  for (const pattern of patterns) {
    const m = html.match(pattern);
    const price = parsePriceNumber(m?.[1]);
    if (price != null) return price;
  }
  return null;
}

/** Generic availability text extractor */
function extractAvailabilityText(html: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const m = html.match(pattern);
    if (m?.[1]) {
      const text = m[1].trim().toLowerCase();
      if (text.includes('in stock') || text.includes('add to cart') || text.includes('available')) return 'In Stock';
      if (text.includes('out of stock') || text.includes('unavailable') || text.includes('sold out')) return 'Out of Stock';
    }
  }
  return null;
}

// --------------- Retailer Adapters ---------------

const RETAILER_ADAPTERS: RetailerAdapter[] = [
  // ── Amazon ──────────────────────────────────────────────────────────────────
  {
    id: 'amazon',
    label: 'Amazon',
    hostname: /amazon\.(com|co\.uk|ca|de|fr|es|it|co\.jp|in|com\.au|com\.br|com\.mx)$/i,
    canonicalize(url, parsed) {
      const asin = extractAsin(url);
      if (asin) return `https://${parsed.hostname}/dp/${asin}`;
      return stripTrackingParams(parsed);
    },
    parse(html, url) {
      const asin = extractAsin(url);
      const result: Partial<ParsedProduct> = {};

      // Title
      const titleMatch =
        extractMetaContent(html, 'og:title') ||
        html.match(/id=["']productTitle["'][^>]*>\s*([^<]+?)\s*<\//i)?.[1]?.trim() ||
        extractTitleTag(html);
      if (titleMatch && !titleMatch.includes('Robot Check')) result.title = titleMatch;

      // Image
      const image =
        extractMetaContent(html, 'og:image') ||
        html.match(/id=["']landingImage["'][^>]+src=["']([^"']+)["']/i)?.[1] ||
        html.match(/id=["']imgBlkFront["'][^>]+src=["']([^"']+)["']/i)?.[1] ||
        null;
      result.image = image || (asin ? `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_SX300_.jpg` : null);

      // Price
      result.price = extractPriceFromPatterns(html, [
        /id=["']priceblock_ourprice["'][^>]*>\s*([^<]+)/i,
        /id=["']priceblock_dealprice["'][^>]*>\s*([^<]+)/i,
        /id=["']price_inside_buybox["'][^>]*>\s*([^<]+)/i,
        /class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([^<]+)/i,
        /"priceAmount"\s*:\s*"?([\d.,]+)/i,
        /"corePriceToPay"[\s\S]{0,200}"price"\s*:\s*"?([\d.,]+)/i,
        /data-asin-price=["']?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── eBay ────────────────────────────────────────────────────────────────────
  {
    id: 'ebay',
    label: 'eBay',
    hostname: /^(www\.)?ebay\.(com|co\.uk|ca|com\.au|de|fr|es|it)$/i,
    canonicalize(url, parsed) {
      const itemId = extractEbayItemId(url);
      if (itemId) return `https://www.ebay.com/itm/${itemId}`;
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*x-item-title__mainTitle[^"']*["'][^>]*><span[^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /class=["'][^"']*x-price-primary[^"']*["'][^>]*>[\s\S]{0,200}([\d,]+\.?\d{0,2})\s*<\/span/i,
        /itemprop=["']price["'][^>]+content=["']([\d.,]+)["']/i,
        /"binPrice"\s*:\s*"?\$?([\d.,]+)/i,
        /"price"\s*:\s*"?\$?([\d.,]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.availability = extractAvailabilityText(html, [
        /id=["']vi-mbe-ux-[^"']*availability[^"']*["'][^>]*>([^<]+)/i,
        /class=["'][^"']*availability[^"']*["'][^>]*>([^<]+)/i,
      ]);

      return result;
    },
  },

  // ── Walmart ─────────────────────────────────────────────────────────────────
  {
    id: 'walmart',
    label: 'Walmart',
    hostname: /^(www\.)?walmart\.(com|ca)$/i,
    canonicalize(url, parsed) {
      const productId = extractWalmartProductId(url);
      if (productId) return `https://${parsed.hostname}/ip/${productId}`;
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        extractMetaContent(html, 'twitter:title') ||
        extractTitleTag(html) ||
        undefined;

      result.image =
        extractMetaContent(html, 'og:image') ||
        extractMetaContent(html, 'twitter:image') ||
        undefined;

      result.price = extractPriceFromPatterns(html, [
        /itemprop=["']price["'][^>]*content=["']([\d.,]+)["']/i,
        /content=["']([\d.,]+)["'][^>]*itemprop=["']price["']/i,
        /"currentPrice"\s*:\s*([\d.]+)/,
        /"salePrice"\s*:\s*([\d.]+)/,
        /"price"\s*:\s*([\d.]+)/,
      ]);

      result.salePrice = extractPriceFromPatterns(html, [/"salePrice"\s*:\s*([\d.]+)/]);
      result.originalPrice = extractPriceFromPatterns(html, [/"listPrice"\s*:\s*([\d.]+)/, /"wasPrice"\s*:\s*([\d.]+)/]);

      return result;
    },
  },

  // ── Temu ────────────────────────────────────────────────────────────────────
  {
    id: 'temu',
    label: 'Temu',
    hostname: /^(www\.)?temu\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*"?([\d.]+)/i,
        /"sale_price"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"origin_price"\s*:\s*"?([\d.]+)/i,
        /"original_price"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Etsy ────────────────────────────────────────────────────────────────────
  {
    id: 'etsy',
    label: 'Etsy',
    hostname: /^(www\.)?etsy\.com$/i,
    canonicalize(url) {
      const listingId = extractEtsyListingId(url);
      if (listingId) return `https://www.etsy.com/listing/${listingId}`;
      try {
        return stripTrackingParams(new URL(url));
      } catch {
        return url;
      }
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*wt-text-title-[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*"?([\d.]+)/i,
        /"salePrice"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"originalPrice"\s*:\s*"?([\d.]+)/i,
        /"fullPrice"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Target ──────────────────────────────────────────────────────────────────
  {
    id: 'target',
    label: 'Target',
    hostname: /^(www\.)?target\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/data-test=["']product-title["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"current_retail"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.salePrice = extractPriceFromPatterns(html, [/"sale_price"\s*:\s*([\d.]+)/i]);
      result.originalPrice = extractPriceFromPatterns(html, [
        /"reg_retail"\s*:\s*([\d.]+)/i,
        /"regular_price"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"availability_status"\s*:\s*"([^"]+)"/i,
        /"purchasable"\s*:\s*(true|false)/i,
      ]);

      return result;
    },
  },

  // ── Costco ──────────────────────────────────────────────────────────────────
  {
    id: 'costco',
    label: 'Costco',
    hostname: /^(www\.)?costco\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*product-h1[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*"?([\d.]+)/i,
        /"your price"\s*[\s\S]{0,50}\$([\d,.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      return result;
    },
  },

  // ── Wayfair ─────────────────────────────────────────────────────────────────
  {
    id: 'wayfair',
    label: 'Wayfair',
    hostname: /^(www\.)?wayfair\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*"?([\d.]+)/i,
        /"salePrice"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*"?([\d.]+)/i,
        /"wasPrice"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Sam's Club ──────────────────────────────────────────────────────────────
  {
    id: 'samsclub',
    label: "Sam's Club",
    hostname: /^(www\.)?samsclub\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*sc-product-title[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"finalPrice"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"listPrice"\s*:\s*([\d.]+)/i,
        /"wasPrice"\s*:\s*([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Best Buy ────────────────────────────────────────────────────────────────
  {
    id: 'bestbuy',
    label: 'Best Buy',
    hostname: /^(www\.)?bestbuy\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*heading-5[^"']*["'][^>]*>([^<]+)<\/h1/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"currentPrice"\s*:\s*([\d.]+)/i,
        /"salePrice"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*([\d.]+)/i,
        /"wasPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"availability"\s*:\s*"([^"]+)"/i,
        /"fulfillmentType"\s*:\s*"([^"]+)"/i,
      ]);

      return result;
    },
  },

  // ── Home Depot ──────────────────────────────────────────────────────────────
  {
    id: 'homedepot',
    label: 'Home Depot',
    hostname: /^(www\.)?homedepot\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*product-title[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"currentPrice"\s*:\s*[\s\S]{0,50}"value"\s*:\s*([\d.]+)/i,
        /"specialPrice"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"originalPrice"\s*:\s*([\d.]+)/i,
        /"wasPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"buyable"\s*:\s*(true|false)/i,
        /"fulfillable"\s*:\s*(true|false)/i,
      ]);

      return result;
    },
  },

  // ── Lowe's ──────────────────────────────────────────────────────────────────
  {
    id: 'lowes',
    label: "Lowe's",
    hostname: /^(www\.)?lowes\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"currentPrice"\s*:\s*([\d.]+)/i,
        /"priceNow"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*([\d.]+)/i,
        /"wasPrice"\s*:\s*([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Macy's ──────────────────────────────────────────────────────────────────
  {
    id: 'macys',
    label: "Macy's",
    hostname: /^(www\.)?macys\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*product-name[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*([\d.]+)/i,
        /"salePriceText"\s*:\s*"\$?([\d.,]+)"/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*([\d.]+)/i,
        /"origPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.salePrice = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Shein ───────────────────────────────────────────────────────────────────
  {
    id: 'shein',
    label: 'Shein',
    hostname: /^(www\.)?shein\.(com|us|co\.uk)$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*product-intro__head-name[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*[\s\S]{0,50}"amount"\s*:\s*"?([\d.]+)/i,
        /"price"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"retailPrice"\s*:\s*[\s\S]{0,50}"amount"\s*:\s*"?([\d.]+)/i,
        /"originalPrice"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Nike ────────────────────────────────────────────────────────────────────
  {
    id: 'nike',
    label: 'Nike',
    hostname: /^(www\.)?nike\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/data-test=["']product-title["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"currentPrice"\s*:\s*([\d.]+)/i,
        /"salePrice"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"fullPrice"\s*:\s*([\d.]+)/i,
        /"msrpPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"productAvailabilityCode"\s*:\s*"([^"]+)"/i,
        /"availability"\s*:\s*"([^"]+)"/i,
      ]);

      return result;
    },
  },

  // ── Chewy ───────────────────────────────────────────────────────────────────
  {
    id: 'chewy',
    label: 'Chewy',
    hostname: /^(www\.)?chewy\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*product-name[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*([\d.]+)/i,
        /"price"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*([\d.]+)/i,
        /"listPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"availability"\s*:\s*"([^"]+)"/i,
        /class=["'][^"']*availability[^"']*["'][^>]*>([^<]+)/i,
      ]);

      return result;
    },
  },

  // ── Sephora ─────────────────────────────────────────────────────────────────
  {
    id: 'sephora',
    label: 'Sephora',
    hostname: /^(www\.)?sephora\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*ProductName[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*"?([\d.]+)/i,
        /"currentPrice"\s*:\s*"?([\d.]+)/i,
        /"price"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"listPrice"\s*:\s*"?([\d.]+)/i,
        /"regularPrice"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Ulta ────────────────────────────────────────────────────────────────────
  {
    id: 'ulta',
    label: 'Ulta',
    hostname: /^(www\.)?ulta\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/class=["'][^"']*ProductMainSection__productName[^"']*["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*"?([\d.]+)/i,
        /"salePrice"\s*:\s*"?([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"regularPrice"\s*:\s*"?([\d.]+)/i,
        /"listPrice"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── AliExpress ──────────────────────────────────────────────────────────────
  {
    id: 'aliexpress',
    label: 'AliExpress',
    hostname: /^(www\.)?aliexpress\.(com|us|ru)$/i,
    canonicalize(url) {
      const itemId = extractAliExpressItemId(url);
      if (itemId) return `https://www.aliexpress.com/item/${itemId}.html`;
      try {
        return stripTrackingParams(new URL(url));
      } catch {
        return url;
      }
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*[\s\S]{0,100}"minAmount"\s*:\s*"?([\d.]+)/i,
        /"price"\s*:\s*"?([\d.]+)/i,
        /"actPrice"\s*:\s*([\d.]+)/i,
        /US\s*\$\s*([\d.]+)/,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"originalPrice"\s*:\s*([\d.]+)/i,
        /"originalMinAmount"\s*:\s*"?([\d.]+)/i,
      ]);

      return result;
    },
  },

  // ── Nordstrom ───────────────────────────────────────────────────────────────
  {
    id: 'nordstrom',
    label: 'Nordstrom',
    hostname: /^(www\.)?nordstrom\.com$/i,
    canonicalize(_url, parsed) {
      return stripTrackingParams(parsed);
    },
    parse(html) {
      const result: Partial<ParsedProduct> = {};

      result.title =
        extractMetaContent(html, 'og:title') ||
        html.match(/data-element=["']product-title["'][^>]*>([^<]+)/i)?.[1]?.trim() ||
        extractTitleTag(html) ||
        undefined;

      result.image = extractMetaContent(html, 'og:image') || undefined;

      result.price = extractPriceFromPatterns(html, [
        /"price"\s*:\s*([\d.]+)/i,
        /"currentPrice"\s*:\s*([\d.]+)/i,
        /\$\s*([\d,]+\.\d{2})/,
      ]);

      result.originalPrice = extractPriceFromPatterns(html, [
        /"originalPrice"\s*:\s*([\d.]+)/i,
        /"regularPrice"\s*:\s*([\d.]+)/i,
      ]);

      result.salePrice = extractPriceFromPatterns(html, [
        /"salePrice"\s*:\s*([\d.]+)/i,
      ]);

      result.availability = extractAvailabilityText(html, [
        /"availability"\s*:\s*"([^"]+)"/i,
        /"isAvailable"\s*:\s*(true|false)/i,
      ]);

      return result;
    },
  },
];

// --------------- Retailer detection ---------------

export function detectRetailer(url: string): RetailerAdapter | null {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname;
    for (const adapter of RETAILER_ADAPTERS) {
      if (adapter.hostname.test(hostname)) return adapter;
    }
  } catch { /* invalid URL */ }
  return null;
}

// --------------- Main parsing entry point ---------------

/**
 * Parse a product from raw HTML given its URL.
 * Uses the fallback chain: JSON-LD → OG/meta → retailer-specific patterns → heuristics.
 */
export function parseProductFromHtml(html: string, url: string): ParsedProduct {
  const adapter = detectRetailer(url);

  let canonicalUrl = url;
  try {
    const parsed = new URL(url);
    canonicalUrl = adapter ? adapter.canonicalize(url, parsed) : stripTrackingParams(parsed);
  } catch { /* keep url */ }

  // Fallback chain
  const jsonLd = extractJsonLd(html);
  const og = extractOpenGraph(html);
  const specific = adapter ? adapter.parse(html, url) : {};

  // Heuristic title fallback
  const heuristicTitle = extractTitleTag(html) || undefined;

  // Heuristic price fallback
  const heuristicPrice = extractPriceFromPatterns(html, [/\$\s*([\d,]+\.\d{2})/]);

  // Merge: prefer JSON-LD > OG > retailer-specific > heuristics
  const rawTitle =
    jsonLd.title || og.title || specific.title || heuristicTitle || 'Product';
  // Safety net: discard titles that look like anti-bot page titles
  const title = BLOCKED_PAGE_TITLES.test(rawTitle.trim()) ? 'Product' : rawTitle;
  const price = jsonLd.price ?? og.price ?? specific.price ?? heuristicPrice ?? null;
  const image = jsonLd.image || og.image || specific.image || null;
  const currency = jsonLd.currency || og.currency || specific.currency || 'USD';
  const availability = jsonLd.availability ?? specific.availability ?? null;
  const salePrice = jsonLd.salePrice ?? specific.salePrice ?? null;
  const originalPrice = jsonLd.originalPrice ?? specific.originalPrice ?? null;

  return {
    retailer: adapter?.id || 'unknown',
    title,
    price,
    currency,
    image,
    canonicalUrl,
    availability,
    salePrice,
    originalPrice,
  };
}
