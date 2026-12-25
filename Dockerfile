# ------------------------------------------------------------
# Stage 1: build (compile NestJS app + generate Prisma client)
# ------------------------------------------------------------
FROM node:22-alpine AS build
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY prisma ./prisma
COPY src ./src

# Generate Prisma client and compile the NestJS application
RUN npx prisma generate
RUN npm run build

# Prune dev dependencies so the runtime image stays lean
RUN npm prune --production --no-audit --no-fund

# ------------------------------------------------------------
# Stage 2: runtime (lean image with compiled app + prod deps)
# ------------------------------------------------------------
FROM node:22-alpine AS runtime
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production

# Copy production node_modules (Prisma client already generated) and compiled app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE 3000

CMD ["node", "dist/main"]
