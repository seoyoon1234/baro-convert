FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --prod --frozen-lockfile
COPY server.js ./
RUN mkdir -p /tmp/baro-convert
ENV PORT=8080 TEMP_DIR=/tmp/baro-convert
EXPOSE 8080
CMD ["node", "server.js"]
