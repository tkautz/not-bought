import crypto from 'node:crypto';
import type { ProductData } from './scraper.js';

const PAAPI_HOST = 'webservices.amazon.com';
const PAAPI_ENDPOINT = '/paapi5/getitems';
const PAAPI_REGION = 'us-east-1';
const PAAPI_SERVICE = 'ProductAdvertisingAPI';

interface AmazonApiConfig {
  accessKey: string;
  secretKey: string;
  partnerTag: string;
}

function getApiConfig(): AmazonApiConfig | null {
  // Support new AMAZON_PAAPI_* names (preferred) with legacy names as fallback
  const accessKey = process.env.AMAZON_PAAPI_ACCESS_KEY || process.env.AMAZON_ACCESS_KEY;
  const secretKey = process.env.AMAZON_PAAPI_SECRET_KEY || process.env.AMAZON_SECRET_KEY;
  const partnerTag = process.env.AMAZON_PAAPI_PARTNER_TAG || process.env.AMAZON_PARTNER_TAG;
  if (!accessKey || !secretKey || !partnerTag) return null;
  return { accessKey, secretKey, partnerTag };
}

export function isAmazonApiConfigured(): boolean {
  return getApiConfig() !== null;
}

// --------------- AWS Signature v4 ---------------

function hmacSha256(key: Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function buildAuthHeaders(payload: string, config: AmazonApiConfig): Record<string, string> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dateStamp = amzDate.slice(0, 8);

  const headers: Record<string, string> = {
    'content-encoding': 'amz-1.0',
    'content-type': 'application/json; charset=utf-8',
    'host': PAAPI_HOST,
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
    '', // empty query string
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${PAAPI_REGION}/${PAAPI_SERVICE}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  let signingKey = hmacSha256(Buffer.from('AWS4' + config.secretKey), dateStamp);
  signingKey = hmacSha256(signingKey, PAAPI_REGION);
  signingKey = hmacSha256(signingKey, PAAPI_SERVICE);
  signingKey = hmacSha256(signingKey, 'aws4_request');

  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  headers['authorization'] = [
    `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${credentialScope}`,
    `SignedHeaders=${signedHeaders}`,
    `Signature=${signature}`,
  ].join(', ');

  return headers;
}

// --------------- PA API v5 request ---------------

export async function fetchFromAmazonApi(asin: string): Promise<ProductData | null> {
  const config = getApiConfig();
  if (!config) return null;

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

  const headers = buildAuthHeaders(payload, config);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`https://${PAAPI_HOST}${PAAPI_ENDPOINT}`, {
      method: 'POST',
      headers,
      body: payload,
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`Amazon PA API error: ${res.status} ${res.statusText}`, body);
      return null;
    }

    const data = await res.json();
    const item = data?.ItemsResult?.Items?.[0];
    if (!item) {
      console.error('Amazon PA API: no items in response');
      return null;
    }

    const name = item.ItemInfo?.Title?.DisplayValue || 'Amazon Product';

    // Price: try Offers.Listings first, then Offers.Summaries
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

    const imageUrl = item.Images?.Primary?.Large?.URL || null;
    const sourceUrl = `https://www.amazon.com/dp/${asin}`;

    return { name, price, imageUrl, sourceUrl };
  } catch (err) {
    console.error('Amazon PA API request failed:', err instanceof Error ? err.message : err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
