import express from 'express';
import cors from 'cors';
import { scrapeProduct, extractAsin, isAmazonUrl } from './scraper.js';
import { fetchFromAmazonApi, isAmazonApiConfigured } from './amazon-api.js';

const app = express();
const PORT = process.env.PORT || 3001;

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : ['http://localhost:8080', 'http://127.0.0.1:8080'];
app.use(cors({ origin: ALLOWED_ORIGINS }));

app.get('/api/product', async (req, res) => {
  const url = req.query.url as string;

  if (!url) {
    res.status(400).json({ error: 'Missing url query parameter' });
    return;
  }

  try {
    new URL(url);
  } catch {
    res.status(400).json({ error: 'Invalid URL' });
    return;
  }

  try {
    // Try Amazon Product Advertising API first for Amazon URLs
    if (isAmazonUrl(url) && isAmazonApiConfigured()) {
      const asin = extractAsin(url);
      if (asin) {
        console.log(`Trying Amazon PA API for ASIN: ${asin}`);
        const apiResult = await fetchFromAmazonApi(asin);
        if (apiResult) {
          console.log(`Amazon PA API success for ASIN: ${asin}`);
          // Emit backward-compat fields alongside new ones
          res.json({
            ...apiResult,
            retailer: 'amazon',
            title: apiResult.name,
            image: apiResult.imageUrl,
            canonicalUrl: apiResult.sourceUrl,
            currency: 'USD',
            availability: null,
            salePrice: null,
            originalPrice: null,
          });
          return;
        }
        console.log(`Amazon PA API failed for ASIN: ${asin}, falling back to scraper`);
      }
    }

    // Fallback: HTML scraping via retailer adapters
    const product = await scrapeProduct(url);
    if (!product) {
      res.status(404).json({ error: 'Could not extract product data' });
      return;
    }

    // Return full ParsedProduct plus backward-compat aliases
    res.json({
      ...product,
      name: product.title,
      imageUrl: product.image,
      sourceUrl: product.canonicalUrl,
    });
  } catch (err) {
    console.error('Scrape error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Product scraper API running on http://localhost:${PORT}`);
});
