import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../netlify/functions/product';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.restoreAllMocks();
});

function parseBody(response: { body: string }) {
  return JSON.parse(response.body) as {
    name: string;
    price: number | null;
    imageUrl: string | null;
    sourceUrl: string;
    errorCode?: string;
  };
}

describe('netlify product function Amazon fallback behavior', () => {
  it('uses Amazon HTML fallback when PA API env vars are missing', async () => {
    delete process.env.AMAZON_PAAPI_ACCESS_KEY;
    delete process.env.AMAZON_PAAPI_SECRET_KEY;
    delete process.env.AMAZON_PAAPI_PARTNER_TAG;

    const html = `<!doctype html><html><head>
      <meta property="og:title" content="Fallback Amazon Product" />
      <meta property="og:image" content="https://images.example.com/p.jpg" />
      <meta property="og:price:amount" content="123.45" />
    </head><body></body></html>`;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(html),
      })
    );

    const response = await handler({
      queryStringParameters: {
        url: 'https://www.amazon.com/Some-Product/dp/B000000001?tag=tracking',
      },
    });

    const body = parseBody(response);
    expect(body.name).toBe('Fallback Amazon Product');
    expect(body.price).toBe(123.45);
    expect(body.imageUrl).toBe('https://images.example.com/p.jpg');
    expect(body.sourceUrl).toBe('https://www.amazon.com/dp/B000000001');
    expect(body.errorCode).toBe('PAAPI_NOT_CONFIGURED');
  });

  it('uses Amazon HTML fallback when PA API returns forbidden', async () => {
    process.env.AMAZON_PAAPI_ACCESS_KEY = 'test-access-key';
    process.env.AMAZON_PAAPI_SECRET_KEY = 'test-secret-key';
    process.env.AMAZON_PAAPI_PARTNER_TAG = 'test-tag-20';

    const html = `<!doctype html><html><head>
      <meta property="og:title" content="Forbidden Fallback Product" />
      <meta property="og:image" content="https://images.example.com/forbidden.jpg" />
      <script type="application/ld+json">{"@type":"Product","offers":{"price":"88.50"}}</script>
    </head><body></body></html>`;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: string) => {
        if (input.includes('/paapi5/getitems')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            statusText: 'Forbidden',
          });
        }

        return Promise.resolve({
          ok: true,
          text: () => Promise.resolve(html),
        });
      })
    );

    const response = await handler({
      queryStringParameters: {
        url: 'https://www.amazon.com/Some-Product/dp/B000000002?ref=abc',
      },
    });

    const body = parseBody(response);
    expect(body.name).toBe('Forbidden Fallback Product');
    expect(body.price).toBe(88.5);
    expect(body.imageUrl).toBe('https://images.example.com/forbidden.jpg');
    expect(body.sourceUrl).toBe('https://www.amazon.com/dp/B000000002');
    expect(body.errorCode).toBe('PAAPI_FORBIDDEN');
  });

  it('returns Unknown product (not "Robot Check") when Amazon serves a bot-detection page', async () => {
    delete process.env.AMAZON_PAAPI_ACCESS_KEY;
    delete process.env.AMAZON_PAAPI_SECRET_KEY;
    delete process.env.AMAZON_PAAPI_PARTNER_TAG;

    const robotCheckHtml = `<!doctype html><html><head>
      <title>Robot Check</title>
      <meta property="og:title" content="Robot Check" />
    </head><body><p>To discuss automated access to Amazon data please contact api-services-support@amazon.com.</p></body></html>`;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(robotCheckHtml),
      })
    );

    const response = await handler({
      queryStringParameters: {
        url: 'https://www.amazon.com/Some-Product/dp/B000000010?tag=tracking',
      },
    });

    const body = parseBody(response);
    expect(body.name).toBe('Unknown product');
    expect(body.price).toBeNull();
    expect(body.imageUrl).toBe(
      'https://m.media-amazon.com/images/P/B000000010.01._SCLZZZZZZZ_SX300_.jpg'
    );
    expect(body.sourceUrl).toBe('https://www.amazon.com/dp/B000000010');
    expect(body.errorCode).toBe('PAAPI_NOT_CONFIGURED');
  });

  it('keeps null-price behavior when PA API and HTML fallback both fail', async () => {
    process.env.AMAZON_PAAPI_ACCESS_KEY = 'test-access-key';
    process.env.AMAZON_PAAPI_SECRET_KEY = 'test-secret-key';
    process.env.AMAZON_PAAPI_PARTNER_TAG = 'test-tag-20';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: string) => {
        if (input.includes('/paapi5/getitems')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            statusText: 'Forbidden',
          });
        }

        return Promise.resolve({ ok: false, text: () => Promise.resolve('') });
      })
    );

    const response = await handler({
      queryStringParameters: {
        url: 'https://www.amazon.com/Some-Product/dp/B000000003?ref=abc',
      },
    });

    const body = parseBody(response);
    expect(body.name).toBe('Unknown product');
    expect(body.price).toBeNull();
    expect(body.imageUrl).toBe(
      'https://m.media-amazon.com/images/P/B000000003.01._SCLZZZZZZZ_SX300_.jpg'
    );
    expect(body.sourceUrl).toBe('https://www.amazon.com/dp/B000000003');
    expect(body.errorCode).toBe('PAAPI_FORBIDDEN');
  });
});
