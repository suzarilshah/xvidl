# xvidl

Cloudflare Worker API to extract video URLs from X/Twitter tweets.

## API

**Endpoint:** `POST /`

**Request:**
```json
{
  "url": "https://x.com/user/status/123456789"
}
```

**Response:**
```json
{
  "video": "https://video.twimg.com/..."
}
```

## Deploy

### Via Cloudflare Dashboard (Git Integration)
1. Connect this repo to Cloudflare Workers
2. Set build command: `npm install && npm run deploy`
3. Pushes to `main` auto-deploy

### Manual
```bash
npm install
npx wrangler login
npm run deploy
```

## iOS Shortcut Setup

1. Create new Shortcut
2. Enable Share Sheet (URLs, Text)
3. Add actions:
   - Get URLs from Input
   - Get Contents of URL (POST to your worker)
   - Get Dictionary Value (key: `video`)
   - Get Contents of URL (the video)
   - Save to Photo Album

## Local Dev

```bash
npm run dev
```

Test:
```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/json" \
  -d '{"url":"https://x.com/user/status/123"}'
```
