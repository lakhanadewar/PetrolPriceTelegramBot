# ==========================================
# STAGE 1: Build and Compile
# ==========================================
FROM node:18-slim AS builder

WORKDIR /usr/src/app

# Copy package configuration files
COPY package*.json tsconfig.json ./

# Install all dependencies (including devDependencies for compiling)
RUN npm ci

# Copy source files, cron, and data
COPY src/ ./src
COPY api/ ./api
COPY cron/ ./cron
COPY data/ ./data

# Compile TypeScript to JavaScript
RUN npm run build

# Remove development dependencies to keep production footprint small
RUN npm prune --production

# ==========================================
# STAGE 2: Production Runtime
# ==========================================
FROM node:18-slim AS runner

WORKDIR /usr/src/app

# Copy production node_modules and compiled code from the builder stage
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/data ./data
COPY --from=builder /usr/src/app/package.json ./package.json

ENV NODE_ENV=production
ENV PORT=3000

# Expose port (useful if routing webhooks locally or in container hosting)
EXPOSE 3000

# Start the bot in long-polling mode (for containerized environments)
CMD ["npm", "start"]
