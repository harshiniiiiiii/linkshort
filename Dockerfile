# Build frontend bundle
FROM node:22-alpine AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Production server
FROM node:22-alpine AS runner
WORKDIR /app/server
ENV NODE_ENV=production
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=client-builder /app/client/dist ../client/dist

EXPOSE 4000
CMD ["node", "src/index.js"]
