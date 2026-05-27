FROM node:20-slim

# Install system dependencies for build and runtime
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including devDependencies to compile Next.js)
RUN npm ci

# Copy application code
COPY . .

# Generate Prisma Client for the target environment
RUN npx prisma generate

# Build Next.js application
RUN npm run build

# Rebuild better-sqlite3 for container environment compatibility
RUN npm rebuild better-sqlite3

# Expose Next.js default port
EXPOSE 3000

# Set default production environment variables
ENV PORT=3000
ENV NODE_ENV=production
ENV DATABASE_URL=file:/app/db/dev.db

# Ensure database is in sync and start application
CMD ["sh", "-c", "npx prisma db push && npm run start"]
