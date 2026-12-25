FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY prisma/ prisma/
RUN npm ci && npx prisma generate
COPY . .
RUN npm run build
ENV NODE_ENV=production
USER node
CMD ["npm","start"]
