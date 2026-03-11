import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { extractAsin, isAmazonUrl, cleanAmazonUrl, isProductUrl, getAsinImageUrl, fetchProductInfo, PLACEHOLDER_NAMES } from './product';

describe('extractAsin', () => {
  it('extracts ASIN from /dp/ URL', () => {
    expect(extractAsin('https://www.amazon.com/Some-Product/dp/B07FBCBY8C/')).toBe('B07FBCBY8C');
  });

  it('extracts ASIN from /dp/ URL with tracking params', () => {
    const url = 'https://www.amazon.com/Sennheiser-IE-40-dynamic-monitors/dp/B07FBCBY8C/?_encoding=UTF8&pd_rd_w=fcJ9k&content-id=amzn1.sym.4efc43db-939e-4a80-abaf-50c6a6b8c631%3Aamzn1.symc.5a16118f-86f0-44cd-8e3e-6c5f82df43d0&pf_rd_p=4efc43db-939e-4a80-abaf-50c6a6b8c631&pf_rd_r=R0WE37HMG3VH2K5RCMZ6&pd_rd_wg=2WBFB&pd_rd_r=4554ca57-7f92-46e0-9a5b-be8550c2f2db&ref_=pd_hp_d_atf_ci_mcx_mr_ca_hp_atf_d';
    expect(extractAsin(url)).toBe('B07FBCBY8C');
  });

  it('extracts ASIN from /gp/product/ URL', () => {
    expect(extractAsin('https://www.amazon.com/gp/product/B07FBCBY8C')).toBe('B07FBCBY8C');
  });

  it('returns null for URL without ASIN', () => {
    expect(extractAsin('https://www.amazon.com/s?k=headphones')).toBeNull();
  });
});

describe('isAmazonUrl', () => {
  it('recognizes amazon.com', () => {
    expect(isAmazonUrl('https://www.amazon.com/dp/B07FBCBY8C')).toBe(true);
  });

  it('recognizes amazon.co.uk', () => {
    expect(isAmazonUrl('https://www.amazon.co.uk/dp/B07FBCBY8C')).toBe(true);
  });

  it('rejects non-Amazon URLs', () => {
    expect(isAmazonUrl('https://www.ebay.com/itm/123')).toBe(false);
  });
});

describe('cleanAmazonUrl', () => {
  it('strips tracking params from amazon.com URL', () => {
    const url = 'https://www.amazon.com/Sennheiser-IE-40-dynamic-monitors/dp/B07FBCBY8C/?_encoding=UTF8&pd_rd_w=fcJ9k&content-id=amzn1.sym.4efc43db-939e-4a80-abaf-50c6a6b8c631%3Aamzn1.symc.5a16118f-86f0-44cd-8e3e-6c5f82df43d0&pf_rd_p=4efc43db-939e-4a80-abaf-50c6a6b8c631&pf_rd_r=R0WE37HMG3VH2K5RCMZ6&pd_rd_wg=2WBFB&pd_rd_r=4554ca57-7f92-46e0-9a5b-be8550c2f2db&ref_=pd_hp_d_atf_ci_mcx_mr_ca_hp_atf_d';
    expect(cleanAmazonUrl(url)).toBe('https://www.amazon.com/dp/B07FBCBY8C');
  });

  it('preserves international domain', () => {
    expect(cleanAmazonUrl('https://www.amazon.co.uk/Some-Product/dp/B07FBCBY8C/?ref=something')).toBe('https://www.amazon.co.uk/dp/B07FBCBY8C');
  });

  it('returns null for non-Amazon URL', () => {
    expect(cleanAmazonUrl('https://www.ebay.com/itm/123')).toBeNull();
  });

  it('returns null for Amazon URL without ASIN', () => {
    expect(cleanAmazonUrl('https://www.amazon.com/s?k=headphones')).toBeNull();
  });

  it('handles simple /dp/ URL without changes needed', () => {
    expect(cleanAmazonUrl('https://www.amazon.com/dp/B07FBCBY8C')).toBe('https://www.amazon.com/dp/B07FBCBY8C');
  });
});

// ======================================================
// Additional utility tests
// ======================================================

describe('isProductUrl', () => {
  it('accepts https URL', () => {
    expect(isProductUrl('https://www.amazon.com/dp/B07FBCBY8C')).toBe(true);
  });

  it('accepts http URL', () => {
    expect(isProductUrl('http://example.com/product')).toBe(true);
  });

  it('accepts URL without protocol (normalizes to https)', () => {
    expect(isProductUrl('www.amazon.com/dp/B07FBCBY8C')).toBe(true);
  });

  it('rejects empty string', () => {
    expect(isProductUrl('')).toBe(false);
  });

  it('rejects random text', () => {
    expect(isProductUrl('not a url at all')).toBe(false);
  });
});

describe('isAmazonUrl – extended', () => {
  it('recognizes a.co short links', () => {
    expect(isAmazonUrl('https://a.co/d/abc123')).toBe(true);
  });

  it('recognizes URL without protocol', () => {
    expect(isAmazonUrl('www.amazon.com/dp/B07FBCBY8C')).toBe(true);
  });

  it('recognizes amazon.de', () => {
    expect(isAmazonUrl('https://www.amazon.de/dp/B07FBCBY8C')).toBe(true);
  });

  it('recognizes amazon.co.jp', () => {
    expect(isAmazonUrl('https://www.amazon.co.jp/dp/B07FBCBY8C')).toBe(true);
  });
});

describe('getAsinImageUrl', () => {
  it('generates correct CDN URL', () => {
    expect(getAsinImageUrl('B07FBCBY8C')).toBe(
      'https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg'
    );
  });
});

describe('PLACEHOLDER_NAMES', () => {
  it('contains expected placeholder names', () => {
    expect(PLACEHOLDER_NAMES.has('Amazon Product')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Product')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Unknown product')).toBe(true);
  });

  it('contains retailer names for blocked-page detection', () => {
    expect(PLACEHOLDER_NAMES.has('Walmart')).toBe(true);
    expect(PLACEHOLDER_NAMES.has("Sam's Club")).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Costco')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Home Depot')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('The Home Depot')).toBe(true);
    expect(PLACEHOLDER_NAMES.has("Lowe's")).toBe(true);
    expect(PLACEHOLDER_NAMES.has("Macy's")).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Nike')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Sephora')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Ulta')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Nordstrom')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Wayfair')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Chewy')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Etsy')).toBe(true);
  });

  it('contains anti-bot page titles', () => {
    expect(PLACEHOLDER_NAMES.has('Robot or human?')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Access Denied')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Pardon Our Interruption')).toBe(true);
    expect(PLACEHOLDER_NAMES.has('Just a moment...')).toBe(true);
  });

  it('does not contain real product names', () => {
    expect(PLACEHOLDER_NAMES.has('Sennheiser IE 40 PRO')).toBe(false);
    expect(PLACEHOLDER_NAMES.has('iRobot Roomba 694 Robot Vacuum')).toBe(false);
    expect(PLACEHOLDER_NAMES.has('Nike Air Force 1')).toBe(false);
  });
});

// ======================================================
// fetchProductInfo tests (mock fetch)
// ======================================================

describe('fetchProductInfo', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockApiResponse(data: Record<string, unknown>, ok = true, status = 200) {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok,
      status,
      json: () => Promise.resolve(data),
    });
  }

  it('returns product data for successful Amazon API response', async () => {
    mockApiResponse({
      name: 'Sennheiser IE 40 PRO',
      price: 99.95,
      imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/71example.jpg',
      sourceUrl: 'https://www.amazon.com/dp/B07FBCBY8C',
    });

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Sennheiser IE 40 PRO');
    expect(result!.price).toBe(99.95);
    expect(result!.imageUrl).toBe('https://images-na.ssl-images-amazon.com/images/I/71example.jpg');
    expect(result!.sourceUrl).toBe('https://www.amazon.com/dp/B07FBCBY8C');
  });

  it('returns placeholder name from API (filtering is UI-side)', async () => {
    mockApiResponse({
      name: 'Amazon Product',
      price: null,
      imageUrl: 'https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg',
      sourceUrl: 'https://www.amazon.com/dp/B07FBCBY8C',
    });

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Amazon Product');
  });

  it('falls back to ASIN CDN image when API fails (500)', async () => {
    mockApiResponse({}, false, 500);

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Unknown product');
    expect(result!.price).toBeNull();
    expect(result!.imageUrl).toBe(
      'https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg'
    );
  });

  it('falls back when API returns empty data', async () => {
    mockApiResponse({ name: null, price: null, imageUrl: null });

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Unknown product');
    expect(result!.imageUrl).toBe(
      'https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg'
    );
  });

  it('handles network error gracefully for Amazon URL', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Unknown product');
    expect(result!.imageUrl).toContain('B07FBCBY8C');
  });

  it('sends a.co URLs straight to API', async () => {
    mockApiResponse({
      name: 'Short Link Product',
      price: 29.99,
      imageUrl: 'https://example.com/img.jpg',
      sourceUrl: 'https://www.amazon.com/dp/B07FBCBY8C',
    });

    const result = await fetchProductInfo('https://a.co/d/abc123');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Short Link Product');

    // Verify fetch was called with the a.co URL
    const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(fetchCall).toContain(encodeURIComponent('https://a.co/d/abc123'));
  });

  it('returns null for non-Amazon URL when API fails', async () => {
    mockApiResponse({}, false, 500);

    const result = await fetchProductInfo('https://www.bestbuy.com/product/123');
    expect(result).toBeNull();
  });

  it('returns product data for non-Amazon URL when API succeeds', async () => {
    mockApiResponse({
      name: 'Best Buy Widget',
      price: 49.99,
      imageUrl: 'https://bestbuy.com/image.jpg',
      sourceUrl: 'https://www.bestbuy.com/product/123',
    });

    const result = await fetchProductInfo('https://www.bestbuy.com/product/123');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('Best Buy Widget');
    expect(result!.price).toBe(49.99);
  });

  it('provides ASIN CDN fallback image when API returns no image', async () => {
    mockApiResponse({
      name: 'Product Without Image',
      price: 15.00,
      imageUrl: null,
      sourceUrl: 'https://www.amazon.com/dp/B07FBCBY8C',
    });

    const result = await fetchProductInfo('https://www.amazon.com/dp/B07FBCBY8C');
    expect(result).not.toBeNull();
    expect(result!.imageUrl).toBe(
      'https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg'
    );
  });

  it('returns null for Amazon search URL (no ASIN)', async () => {
    const result = await fetchProductInfo('https://www.amazon.com/s?k=headphones');
    expect(result).toBeNull();
  });
});
