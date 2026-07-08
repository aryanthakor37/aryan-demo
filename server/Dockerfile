# Stage 1: Build & Dependencies
FROM node:18-alpine AS builder

WORKDIR /usr/src/app

COPY package*.json ./

# Install development and production dependencies
RUN npm ci

COPY . .

# Stage 2: Production Release
FROM node:18-alpine AS runner

WORKDIR /usr/src/app

ENV NODE_ENV=production

# Copy built resources from Stage 1
COPY --from=builder /usr/src/app/package*.json ./
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app ./

# Create sandbox folders for local filesystem storage logic and logs
RUN mkdir -p uploads logs && chown -R node:node /usr/src/app

USER node

EXPOSE 5000

CMD ["node", "server.js"]
