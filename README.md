# Autonomous Blog

Automated Web3/AI/tech blog with LLM-generated content and affiliate monetization.

## Project State

✅ **Initialized** - All dependencies installed via npm  
✅ **Prisma Client** - Generated and ready  
✅ **Stub Files** - All file stubs created in correct locations  

## Quick Start

```bash
# 1. Configure environment
cp .env.example .env.local
# Edit .env.local with your values

# 2. Push database schema (requires PostgreSQL)
npx prisma db push

# 3. Run development server
npm run dev
```

## Structure

```
autonomous-blog/
├── app/                    # Next.js App Router
│   ├── api/               # Backend endpoints
│   ├── blog/[slug]/       # Article pages
│   ├── admin/dashboard/   # Monitoring UI
│   └── go/[productId]/    # Affiliate redirects
├── lib/                    # Shared libraries
│   ├── services/          # Business logic
│   ├── prompts/           # LLM system prompt
│   └── utils/             # Helper functions
├── prisma/                 # Database layer
├── components/             # UI components
└── tasks/                  # Cron job documentation
```

## Endpoints

- `POST /api/orchestrate` - Run full pipeline (requires auth)
- `POST /api/ingest` - Fetch sources only
- `POST /api/generate` - Generate articles only
- `GET /admin/dashboard` - Monitor pipeline status