import { describe, it, expect, vi, beforeEach } from 'vitest';
import { scrapeProduct, extractAsin, isAmazonUrl } from './scraper';

// --------------- HTML fixtures ---------------

function amazonPage(options: {
  ogTitle?: string;
  productTitle?: string;
  titleTag?: string;
  ogImage?: string;
  landingImage?: string;
  imgBlkFront?: string;
  jsonLd?: string;
  metaPrice?: { property: string; value: string };
  priceSelector?: { selector: string; text: string };
  dataAsinPrice?: string;
  priceAmountJson?: string;
  dollarText?: string;
}): string {
  const meta: string[] = [];
  if (options.ogTitle) meta.push(`<meta property="og:title" content="${options.ogTitle}" />`);
  if (options.ogImage) meta.push(`<meta property="og:image" content="${options.ogImage}" />`);
  if (options.metaPrice) {
    meta.push(`<meta property="${options.metaPrice.property}" content="${options.metaPrice.value}" />`);
  }

  const bodyParts: string[] = [];
  if (options.productTitle) {
    bodyParts.push(`<span id="productTitle"> ${options.productTitle} </span>`);
  }
  if (options.landingImage) {
    bodyParts.push(`<img id="landingImage" src="${options.landingImage}" />`);
  }
  if (options.imgBlkFront) {
    bodyParts.push(`<img id="imgBlkFront" src="${options.imgBlkFront}" />`);
  }

  // Price selectors
  if (options.priceSelector) {
    const { selector, text } = options.priceSelector;
    if (selector === '.a-price .a-offscreen') {
      bodyParts.push(`<span class="a-price"><span class="a-offscreen">${text}</span></span>`);
    } else if (selector === '#priceblock_ourprice') {
      bodyParts.push(`<span id="priceblock_ourprice">${text}</span>`);
    } else if (selector === '#corePrice_feature_div .a-offscreen') {
      bodyParts.push(`<div id="corePrice_feature_div"><span class="a-offscreen">${text}</span></div>`);
    } else if (selector === '.a-color-price') {
      bodyParts.push(`<span class="a-color-price">${text}</span>`);
    }
  }

  if (options.dataAsinPrice) {
    bodyParts.push(`<div data-asin-price="${options.dataAsinPrice}"></div>`);
  }

  if (options.dollarText) {
    bodyParts.push(`<p>${options.dollarText}</p>`);
  }

  let head = meta.join('\n');
  if (options.titleTag) head += `\n<title>${options.titleTag}</title>`;
  if (options.jsonLd) head += `\n<script type="application/ld+json">${options.jsonLd}</script>`;
  if (options.priceAmountJson) {
    bodyParts.push(`<script>var config = {"priceAmount": "${options.priceAmountJson}"};</script>`);
  }

  // Pad body to > 1000 chars to avoid the short-HTML retry filter
  const padding = '<!-- padding -->' + 'x'.repeat(1200);

  return `<!DOCTYPE html><html><head>${head}</head><body>${bodyParts.join('\n')}\n${padding}</body></html>`;
}

const AMAZON_URL = 'https://www.amazon.com/Some-Product/dp/B07FBCBY8C/';
const GENERIC_URL = 'https://www.bestbuy.com/some-product';

// --------------- Mock fetch ---------------

function mockFetchWith(html: string) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    text: () => Promise.resolve(html),
  }));
}

function mockFetchFail() {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
}

function mockFetchNonOk() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false,
    text: () => Promise.resolve(''),
  }));
}

beforeEach(() => {
  vi.restoreAllMocks();
});

// ======================================================
// Unit tests for exported helpers
// ======================================================

describe('extractAsin (server)', () => {
  it('extracts from /dp/ path', () => {
    expect(extractAsin('https://www.amazon.com/dp/B07FBCBY8C')).toBe('B07FBCBY8C');
  });

  it('extracts from /gp/product/ path', () => {
    expect(extractAsin('https://www.amazon.com/gp/product/B07FBCBY8C')).toBe('B07FBCBY8C');
  });

  it('extracts from /ASIN/ path', () => {
    expect(extractAsin('https://www.amazon.com/ASIN/B07FBCBY8C')).toBe('B07FBCBY8C');
  });

  it('returns null for search URL', () => {
    expect(extractAsin('https://www.amazon.com/s?k=headphones')).toBeNull();
  });
});

describe('isAmazonUrl (server)', () => {
  it('recognizes amazon.com', () => {
    expect(isAmazonUrl('https://www.amazon.com/dp/B07FBCBY8C')).toBe(true);
  });

  it('recognizes amazon.co.uk', () => {
    expect(isAmazonUrl('https://www.amazon.co.uk/dp/B07FBCBY8C')).toBe(true);
  });

  it('recognizes amazon.de', () => {
    expect(isAmazonUrl('https://www.amazon.de/dp/B07FBCBY8C')).toBe(true);
  });

  it('rejects non-Amazon', () => {
    expect(isAmazonUrl('https://www.ebay.com/itm/123')).toBe(false);
  });

  it('rejects invalid URL', () => {
    expect(isAmazonUrl('not a url')).toBe(false);
  });
});

// ======================================================
// Integration tests through scrapeProduct
// Note: scrapeProduct now returns ParsedProduct with fields:
//   title (was name), image (was imageUrl), canonicalUrl (was sourceUrl)
// ======================================================

describe('scrapeProduct – Amazon name extraction', () => {
  it('extracts name from og:title', async () => {
    mockFetchWith(amazonPage({ ogTitle: 'Sennheiser IE 40 PRO' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.title).toBe('Sennheiser IE 40 PRO');
  });

  it('falls back to #productTitle when og:title missing', async () => {
    mockFetchWith(amazonPage({ productTitle: 'Sony WH-1000XM5' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.title).toBe('Sony WH-1000XM5');
  });

  it('falls back to <title> tag when both missing', async () => {
    mockFetchWith(amazonPage({ titleTag: 'AirPods Pro - Amazon.com' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.title).toBe('AirPods Pro - Amazon.com');
  });

  it('returns null for Robot Check page (filtered by fetchPageWithRetry)', async () => {
    // fetchPageWithRetry checks for "Robot Check" in the HTML and rejects it,
    // retrying up to maxRetries times. When all retries return Robot Check,
    // fetchPageWithRetry returns null, so scrapeProduct returns null.
    mockFetchWith(amazonPage({ ogTitle: 'Robot Check' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result).toBeNull();
  }, 15000);

  it('returns default title for empty page', async () => {
    mockFetchWith(amazonPage({}));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.title).toBe('Product');
  });
});

describe('scrapeProduct – Amazon image extraction', () => {
  it('extracts image from og:image', async () => {
    mockFetchWith(amazonPage({ ogImage: 'https://images-na.ssl-images-amazon.com/images/I/71example.jpg' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.image).toBe('https://images-na.ssl-images-amazon.com/images/I/71example.jpg');
  });

  it('falls back to #landingImage', async () => {
    mockFetchWith(amazonPage({ landingImage: 'https://images-na.ssl-images-amazon.com/images/I/landing.jpg' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.image).toBe('https://images-na.ssl-images-amazon.com/images/I/landing.jpg');
  });

  it('falls back to #imgBlkFront', async () => {
    mockFetchWith(amazonPage({ imgBlkFront: 'https://images-na.ssl-images-amazon.com/images/I/front.jpg' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.image).toBe('https://images-na.ssl-images-amazon.com/images/I/front.jpg');
  });

  it('falls back to ASIN CDN image when no DOM image found', async () => {
    mockFetchWith(amazonPage({}));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.image).toBe('https://m.media-amazon.com/images/P/B07FBCBY8C.01._SCLZZZZZZZ_SX300_.jpg');
  });
});

describe('scrapeProduct – Amazon price extraction via JSON-LD', () => {
  it('extracts price from standard Product offers', async () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      offers: { '@type': 'Offer', price: '99.95', priceCurrency: 'USD' },
    });
    mockFetchWith(amazonPage({ jsonLd }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(99.95);
  });

  it('extracts price from AggregateOffer lowPrice', async () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      offers: { '@type': 'AggregateOffer', lowPrice: '49.99', highPrice: '79.99' },
    });
    mockFetchWith(amazonPage({ jsonLd }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(49.99);
  });

  it('extracts price from @graph format', async () => {
    const jsonLd = JSON.stringify({
      '@graph': [{ '@type': 'Product', offers: { price: '29.99' } }],
    });
    mockFetchWith(amazonPage({ jsonLd }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(29.99);
  });

  it('handles malformed JSON-LD gracefully', async () => {
    mockFetchWith(amazonPage({ jsonLd: '{invalid json' }));
    const result = await scrapeProduct(AMAZON_URL);
    // Price should be null since JSON-LD parsing failed and no other source exists
    expect(result?.price).toBeNull();
  });

  it('rejects zero price', async () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      offers: { price: '0' },
    });
    mockFetchWith(amazonPage({ jsonLd }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBeNull();
  });
});

describe('scrapeProduct – Amazon price extraction via meta tags', () => {
  it('extracts from og:price:amount', async () => {
    mockFetchWith(amazonPage({ metaPrice: { property: 'og:price:amount', value: '34.99' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(34.99);
  });

  it('extracts from product:price:amount', async () => {
    mockFetchWith(amazonPage({ metaPrice: { property: 'product:price:amount', value: '59.00' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(59);
  });

  it('handles comma-formatted price', async () => {
    mockFetchWith(amazonPage({ metaPrice: { property: 'og:price:amount', value: '1,299.99' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(1299.99);
  });
});

describe('scrapeProduct – Amazon price extraction via DOM selectors', () => {
  it('extracts from .a-price .a-offscreen', async () => {
    mockFetchWith(amazonPage({ priceSelector: { selector: '.a-price .a-offscreen', text: '$49.99' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(49.99);
  });

  it('extracts from #priceblock_ourprice', async () => {
    mockFetchWith(amazonPage({ priceSelector: { selector: '#priceblock_ourprice', text: '$129.00' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(129);
  });

  it('extracts from #corePrice_feature_div .a-offscreen', async () => {
    mockFetchWith(amazonPage({ priceSelector: { selector: '#corePrice_feature_div .a-offscreen', text: '$79.95' } }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(79.95);
  });
});

describe('scrapeProduct – Amazon price extraction via regex', () => {
  it('extracts from data-asin-price attribute', async () => {
    mockFetchWith(amazonPage({ dataAsinPrice: '39.99' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(39.99);
  });

  it('extracts from priceAmount JSON', async () => {
    mockFetchWith(amazonPage({ priceAmountJson: '24.99' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(24.99);
  });

  it('rejects price over 1,000,000', async () => {
    mockFetchWith(amazonPage({ dollarText: '$1,000,001.00' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBeNull();
  });
});

describe('scrapeProduct – price cascade priority', () => {
  it('JSON-LD price takes priority over DOM selectors', async () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      offers: { price: '89.99' },
    });
    mockFetchWith(amazonPage({
      jsonLd,
      priceSelector: { selector: '.a-price .a-offscreen', text: '$99.99' },
    }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(89.99);
  });

  it('meta price used when JSON-LD missing', async () => {
    mockFetchWith(amazonPage({
      metaPrice: { property: 'og:price:amount', value: '45.00' },
      priceSelector: { selector: '.a-price .a-offscreen', text: '$55.00' },
    }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.price).toBe(45);
  });
});

describe('scrapeProduct – canonicalUrl cleaning', () => {
  it('returns canonical Amazon URL (strips tracking params)', async () => {
    mockFetchWith(amazonPage({ ogTitle: 'Test Product' }));
    const dirtyUrl = 'https://www.amazon.com/Some-Product/dp/B07FBCBY8C/?ref=sr_1_1&tracking=abc';
    const result = await scrapeProduct(dirtyUrl);
    expect(result?.canonicalUrl).toBe('https://www.amazon.com/dp/B07FBCBY8C');
  });
});

describe('scrapeProduct – generic (non-Amazon) product', () => {
  it('extracts title and image from og: meta', async () => {
    const html = `<!DOCTYPE html><html><head>
      <meta property="og:title" content="Best Buy Widget" />
      <meta property="og:image" content="https://bestbuy.com/image.jpg" />
      <title>Fallback Title</title>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct(GENERIC_URL);
    expect(result?.title).toBe('Best Buy Widget');
    expect(result?.image).toBe('https://bestbuy.com/image.jpg');
  });

  it('falls back to twitter:title', async () => {
    const html = `<!DOCTYPE html><html><head>
      <meta name="twitter:title" content="Twitter Title" />
    </head><body>${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct(GENERIC_URL);
    expect(result?.title).toBe('Twitter Title');
  });

  it('falls back to <title> tag', async () => {
    const html = `<!DOCTYPE html><html><head>
      <title>Page Title</title>
    </head><body>${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct(GENERIC_URL);
    expect(result?.title).toBe('Page Title');
  });

  it('returns "Product" when no metadata found', async () => {
    const html = `<!DOCTYPE html><html><head></head><body>${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct(GENERIC_URL);
    expect(result?.title).toBe('Product');
  });
});

describe('scrapeProduct – retailer detection', () => {
  it('identifies amazon retailer', async () => {
    mockFetchWith(amazonPage({ ogTitle: 'Test' }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.retailer).toBe('amazon');
  });

  it('identifies bestbuy retailer', async () => {
    const html = `<!DOCTYPE html><html><head>
      <meta property="og:title" content="Widget" />
    </head><body>${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct(GENERIC_URL);
    expect(result?.retailer).toBe('bestbuy');
  });

  it('returns currency field', async () => {
    const jsonLd = JSON.stringify({
      '@type': 'Product',
      offers: { price: '29.99', priceCurrency: 'USD' },
    });
    mockFetchWith(amazonPage({ jsonLd }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result?.currency).toBe('USD');
  });
});

describe('scrapeProduct – non-Amazon blocked page detection', () => {
  it('returns null for Walmart "Robot or human?" page', async () => {
    const html = `<!DOCTYPE html><html><head><title>Robot or human?</title></head><body>
      <h1>Robot or human?</h1>
      <p>Please complete the security check to continue.</p>
      ${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct('https://www.walmart.com/ip/604342441');
    expect(result).toBeNull();
  }, 15000);

  it('returns null for Sam\'s Club anti-bot page', async () => {
    const html = `<!DOCTYPE html><html><head><title>Sam's Club</title></head><body>
      <p>Let us know you're not a robot</p>
      <div class="captcha-container"></div>
      ${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct('https://www.samsclub.com/p/product/prod123');
    expect(result).toBeNull();
  }, 15000);

  it('returns null for Cloudflare challenge page', async () => {
    const html = `<!DOCTYPE html><html><head><title>Just a moment...</title></head><body>
      <div id="cf-browser-verification" class="cf-im-under-attack"></div>
      ${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct('https://www.nike.com/t/air-force-1');
    expect(result).toBeNull();
  }, 15000);

  it('returns null for PerimeterX challenge page', async () => {
    const html = `<!DOCTYPE html><html><head><title>Access Denied</title></head><body>
      <div id="px-captcha"></div>
      ${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct('https://www.nordstrom.com/s/product/123');
    expect(result).toBeNull();
  }, 15000);

  it('does NOT reject legitimate product page containing "robot" in name', async () => {
    const html = `<!DOCTYPE html><html><head>
      <title>iRobot Roomba 694 Robot Vacuum - Best Deal</title>
      <meta property="og:title" content="iRobot Roomba 694 Robot Vacuum" />
      <meta property="og:image" content="https://example.com/roomba.jpg" />
    </head><body>
      <p>Price: $274.00</p>
      ${'x'.repeat(1200)}</body></html>`;
    mockFetchWith(html);
    const result = await scrapeProduct('https://www.bestbuy.com/site/irobot-roomba/123.p');
    expect(result).not.toBeNull();
    expect(result?.title).toBe('iRobot Roomba 694 Robot Vacuum');
  });
});

describe('scrapeProduct – error handling', () => {
  it('returns null when fetch fails', async () => {
    mockFetchFail();
    const result = await scrapeProduct(AMAZON_URL);
    expect(result).toBeNull();
  });

  it('returns null when response is not ok', async () => {
    mockFetchNonOk();
    const result = await scrapeProduct(AMAZON_URL);
    expect(result).toBeNull();
  });

  it('returns null for Robot Check response (retry exhaustion)', async () => {
    const robotHtml = `<!DOCTYPE html><html><head><title>Robot Check</title></head><body>
      <p>Sorry, we just need to make sure you're not a robot.</p>
      <p>api-services-support@amazon.com</p>${'x'.repeat(1200)}</body></html>`;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(robotHtml),
    }));
    const result = await scrapeProduct(AMAZON_URL);
    expect(result).toBeNull();
  }, 15000);
});
