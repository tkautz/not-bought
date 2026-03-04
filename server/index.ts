import express from 'express';
import cors from 'cors';
import { scrapeProduct } from './scraper.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: ['http://localhost:8080', 'http://127.0.0.1:8080'] }));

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
    const product = await scrapeProduct(url);
    if (!product) {
      res.status(404).json({ error: 'Could not extract product data' });
      return;
    }
    res.json(product);
  } catch (err) {
    console.error('Scrape error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Product scraper API running on http://localhost:${PORT}`);
});
