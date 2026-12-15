# Decisions

## Package management

- npm is the only package manager.
- `package-lock.json` is committed and reproducible installs use `npm ci`.

## Runtime

- Node 22 is pinned in `.nvmrc`.
- Dependency versions are exact pins in `package.json`.
- No pnpm or Corepack configuration is used.
- Foundation dependencies are pinned in `package.json` and committed in `package-lock.json`.

## Phase 0 scope

- Prisma contains only the generator and PostgreSQL datasource; domain models are deferred to Phase 1.
- The gateway, domain routes, authentication, seed data, and later queues are deferred to their respective phases.
