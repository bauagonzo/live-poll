# Live Poll — Cloudflare Workers + D1

A real-time polling app running on Cloudflare Pages with a D1 database backend, powered by Hono.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- A [Cloudflare account](https://dash.cloudflare.com/)
- Wrangler CLI (included as dev dependency)

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create a `.dev.vars` file** (copy from example):
   ```bash
   cp .dev.vars.example .dev.vars
   ```

3. **Run the D1 migration locally:**
   ```bash
   npm run migrate:local
   ```

4. **Start the dev server:**
   ```bash
   npm run dev
   ```

## Cloudflare Deployment

1. **Create the D1 database:**
   ```bash
   npx wrangler d1 create live-poll-db
   ```
   Copy the `database_id` from the output into `wrangler.toml`.

2. **Run migrations on the remote database:**
   ```bash
   npm run migrate:remote
   ```

3. **Set the admin password secret:**
   ```bash
   npx wrangler pages secret put ADMIN_PASSWORD
   ```

4. **Deploy:**
   ```bash
   npm run deploy
   ```

## Project Structure

```
├── public/           # Static frontend (served by Pages)
│   └── index.html
├── src/
│   └── index.ts      # Hono Worker entry point (API routes)
├── migrations/
│   └── 0001_init.sql  # D1 schema migration
├── wrangler.toml      # Cloudflare config
├── .dev.vars.example  # Example env vars for local dev
└── package.json
```

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/admin/login` | Admin authentication |
| POST | `/api/polls` | Create a poll (admin) |
| GET | `/api/polls` | List all polls |
| GET | `/api/polls/:id/voted/:sessionId` | Check if voted |
| POST | `/api/polls/:id/vote` | Submit a vote |
| DELETE | `/api/polls/:id` | Delete a poll (admin) |
