FROM node:22-bookworm

WORKDIR /app

# Install dependencies first for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy source and build both front-end entry points.
COPY . .
RUN npm run build

ENV NODE_ENV=production
# SQLite database lives on the mounted persistent disk.
ENV DATA_DIR=/data
ENV PORT=5000

EXPOSE 5000
CMD ["npm", "start"]
