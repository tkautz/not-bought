import { describe, it, expect } from 'vitest';
import {
  isBlockedPage,
  parseProductFromHtml,
  extractJsonLd,
  extractOpenGraph,
  stripTrackingParams,
} from './retailer-adapters';

// --------------- isBlockedPage ---------------

describe('isBlockedPage', () => {
  it('detects Walmart "Robot or human?" page', () => {
    const html = `<html><head><title>Robot or human?</title></head><body>
      <p>Robot or human?</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects Sam\'s Club "Let us know you\'re not a robot" page', () => {
    const html = `<html><head><title>Sam's Club</title></head><body>
      <p>Let us know you're not a robot</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects Amazon Robot Check page', () => {
    const html = `<html><head><title>Robot Check</title></head><body>
      <p>api-services-support@amazon.com</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects Cloudflare challenge page', () => {
    const html = `<html><head><title>Just a moment...</title></head><body>
      <div id="cf-browser-verification"></div>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects PerimeterX challenge page', () => {
    const html = `<html><head><title>Access Denied</title></head><body>
      <div id="px-captcha"></div>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects Akamai "Pardon Our Interruption" page', () => {
    const html = `<html><head><title>Pardon Our Interruption</title></head><body>
      <p>Pardon Our Interruption</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects "Are you a robot?" page', () => {
    const html = `<html><head><title>Security Check</title></head><body>
      <p>Are you a robot?</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects Distil Networks blocked page', () => {
    const html = `<html><head><title>Blocked</title></head><body>
      <div class="distil_r_blocked"></div>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('detects "Access Denied" title even without body indicators', () => {
    const html = `<html><head><title>Access Denied</title></head><body>
      <p>You don't have permission to access this page.</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(true);
  });

  it('does NOT flag normal product HTML', () => {
    const html = `<html><head>
      <title>Sennheiser IE 40 PRO - Amazon.com</title>
      <meta property="og:title" content="Sennheiser IE 40 PRO" />
      <meta property="og:image" content="https://example.com/img.jpg" />
    </head><body><p>Great headphones for $99.99</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(false);
  });

  it('does NOT flag product names containing "robot" (e.g., iRobot Roomba)', () => {
    const html = `<html><head>
      <title>iRobot Roomba 694 Robot Vacuum - Amazon.com</title>
      <meta property="og:title" content="iRobot Roomba 694 Robot Vacuum" />
    </head><body>
      <span id="productTitle">iRobot Roomba 694 Robot Vacuum</span>
      <p>Price: $274.00</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(false);
  });

  it('does NOT flag product names containing "human" (e.g., Human Made)', () => {
    const html = `<html><head>
      <title>Human Made T-Shirt</title>
    </head><body><p>$85.00</p>${'x'.repeat(1200)}</body></html>`;
    expect(isBlockedPage(html)).toBe(false);
  });
});

// --------------- parseProductFromHtml blocked-title safety net ---------------

describe('parseProductFromHtml – blocked-title safety net', () => {
  it('replaces "Robot or human?" title with "Product" fallback', () => {
    const html = `<html><head>
      <title>Robot or human?</title>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.walmart.com/ip/123');
    expect(result.title).toBe('Product');
  });

  it('replaces "Access Denied" title with "Product" fallback', () => {
    const html = `<html><head>
      <title>Access Denied</title>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.target.com/p/test');
    expect(result.title).toBe('Product');
  });

  it('replaces "Just a moment..." title with "Product" fallback', () => {
    const html = `<html><head>
      <title>Just a moment...</title>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.nike.com/t/shoe');
    expect(result.title).toBe('Product');
  });

  it('preserves legitimate product titles', () => {
    const html = `<html><head>
      <title>Apple AirPods Pro (2nd Generation)</title>
      <meta property="og:title" content="Apple AirPods Pro (2nd Generation)" />
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.apple.com/shop/product/test');
    expect(result.title).toBe('Apple AirPods Pro (2nd Generation)');
  });

  it('preserves titles containing "robot" in product names', () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      name: 'iRobot Roomba 694 Robot Vacuum',
      offers: { price: '274.00', priceCurrency: 'USD' },
    });
    const html = `<html><head>
      <script type="application/ld+json">${jsonLd}</script>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.amazon.com/dp/B08SP5GYJK');
    expect(result.title).toBe('iRobot Roomba 694 Robot Vacuum');
    expect(result.price).toBe(274);
  });
});

// --------------- parseProductFromHtml fallback chain ---------------

describe('parseProductFromHtml – extraction fallback chain', () => {
  it('JSON-LD takes priority over OG and retailer-specific', () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      name: 'JSON-LD Title',
      image: 'https://example.com/jsonld.jpg',
      offers: { price: '50.00', priceCurrency: 'USD' },
    });
    const html = `<html><head>
      <meta property="og:title" content="OG Title" />
      <meta property="og:image" content="https://example.com/og.jpg" />
      <meta property="og:price:amount" content="60.00" />
      <script type="application/ld+json">${jsonLd}</script>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.bestbuy.com/product/123');
    expect(result.title).toBe('JSON-LD Title');
    expect(result.image).toBe('https://example.com/jsonld.jpg');
    expect(result.price).toBe(50);
  });

  it('OG tags used when JSON-LD is absent', () => {
    const html = `<html><head>
      <meta property="og:title" content="OG Title" />
      <meta property="og:image" content="https://example.com/og.jpg" />
      <meta property="og:price:amount" content="35.99" />
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.bestbuy.com/product/123');
    expect(result.title).toBe('OG Title');
    expect(result.image).toBe('https://example.com/og.jpg');
    expect(result.price).toBe(35.99);
  });

  it('retailer-specific patterns used when JSON-LD and OG are absent', () => {
    const html = `<html><head>
      <title>Walmart Product Page</title>
    </head><body>
      <script>var data = {"currentPrice": 29.99};</script>
    ${' '.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.walmart.com/ip/123456');
    expect(result.price).toBe(29.99);
    expect(result.retailer).toBe('walmart');
  });

  it('returns partial result when only name and image available', () => {
    const html = `<html><head>
      <meta property="og:title" content="Fenty Gloss Bomb" />
      <meta property="og:image" content="https://example.com/fenty.jpg" />
    </head><body>${'x'.repeat(1200)}</body></html>`;
    const result = parseProductFromHtml(html, 'https://www.sephora.com/product/test');
    expect(result.title).toBe('Fenty Gloss Bomb');
    expect(result.image).toBe('https://example.com/fenty.jpg');
    expect(result.price).toBeNull();
  });
});

// --------------- stripTrackingParams ---------------

describe('stripTrackingParams', () => {
  it('removes utm parameters', () => {
    const url = new URL('https://example.com/product?utm_source=google&utm_medium=cpc&id=123');
    const result = stripTrackingParams(url);
    expect(result).toContain('id=123');
    expect(result).not.toContain('utm_source');
    expect(result).not.toContain('utm_medium');
  });

  it('removes gclid and fbclid', () => {
    const url = new URL('https://example.com/product?gclid=abc&fbclid=def&sku=123');
    const result = stripTrackingParams(url);
    expect(result).toContain('sku=123');
    expect(result).not.toContain('gclid');
    expect(result).not.toContain('fbclid');
  });

  it('removes hash', () => {
    const url = new URL('https://example.com/product#section1');
    const result = stripTrackingParams(url);
    expect(result).not.toContain('#section1');
  });

  it('preserves non-tracking parameters', () => {
    const url = new URL('https://example.com/product?color=blue&size=M');
    const result = stripTrackingParams(url);
    expect(result).toContain('color=blue');
    expect(result).toContain('size=M');
  });
});
