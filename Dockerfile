FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/
COPY apps/web/package.json apps/web/tsconfig.json ./apps/web/

RUN npm install --no-audit --no-fund

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY apps/web ./apps/web

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3090
ENV DATABASE_PATH=/app/data/capstone_proto.db
ENV UPLOAD_DIR=/app/uploads

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/

RUN npm install --omit=dev --no-audit --no-fund

COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/samples ./apps/api/samples
COPY --from=builder /app/apps/web/dist ./apps/web/dist

RUN mkdir -p /app/data /app/uploads/reviews /app/uploads/receipts \
    && chown -R node:node /app

USER node
EXPOSE 3090
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3090/healthz || exit 1

CMD ["node", "apps/api/dist/server.js"]
