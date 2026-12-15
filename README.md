# Garage Pro API

## Requirements

- Node.js 22
- npm 10+
- Docker with Docker Compose

## Setup

```bash
npm ci
cp .env.example .env
docker compose up -d
npm run start:dev
```

## Checks

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run prisma:validate
npm run prisma:migrate:status
```

Swagger is available at `/api/docs` and health is available at `/health`.
