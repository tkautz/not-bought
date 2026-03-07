# NotBought

Track what you didn't buy, watch your savings grow, and see how much you'd have if you invested it. Your tiny robot financial companion.

## What it does

- Log purchases you resisted making
- See your savings accumulate over time
- Project future wealth if those savings were invested
- Organise items into collections
- Set and track savings goals
- Earn achievements for spending discipline

## Tech stack

- **React 18** + **TypeScript**
- **Vite** (build tool)
- **Tailwind CSS** + **shadcn/ui** (styling & components)
- **next-themes** (dark/light mode)
- **Netlify** (hosting + serverless functions)
- **PWA** — installable on mobile with offline support

## Local development

```bash
# Install dependencies
npm install

# Start the frontend dev server
npm run dev

# Start both frontend and local API server
npm run dev:all
```

The app runs at `http://localhost:8080`.

## Building for production

```bash
npm run build
```

Output is in `dist/`. Deploy to Netlify (or any static host) — the `netlify.toml` is already configured.

## Environment variables

Copy `.env.example` to `.env` and fill in values to enable the optional Amazon product lookup feature. The app works fully without them.

## Testing

```bash
npm test
```
