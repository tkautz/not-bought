import { describe, it, expect } from 'vitest';
import { extractAsin, isAmazonUrl, cleanAmazonUrl, getCamelCamelCamelUrl, getCamelPriceHistoryChartUrl } from './product';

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

describe('getCamelCamelCamelUrl', () => {
  it('generates correct CCC URL from ASIN', () => {
    expect(getCamelCamelCamelUrl('B07FBCBY8C')).toBe('https://camelcamelcamel.com/product/B07FBCBY8C');
  });
});

describe('getCamelPriceHistoryChartUrl', () => {
  it('generates chart URL with default dimensions', () => {
    const url = getCamelPriceHistoryChartUrl('B07FBCBY8C');
    expect(url).toContain('charts.camelcamelcamel.com/us/B07FBCBY8C/amazon.png');
    expect(url).toContain('w=725');
    expect(url).toContain('h=440');
  });

  it('accepts custom dimensions', () => {
    const url = getCamelPriceHistoryChartUrl('B07FBCBY8C', { width: 400, height: 200 });
    expect(url).toContain('w=400');
    expect(url).toContain('h=200');
  });
});
