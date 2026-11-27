# Kanakku (கணக்கு) — runs the website and its API in one small container.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=8080

# Install the one dependency first (better caching).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

# App code. Secrets are NOT copied: the key comes from the environment at run time.
COPY server.mjs ./
COPY netlify ./netlify
COPY public ./public

# Run as the non-root "node" user.
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server.mjs"]
