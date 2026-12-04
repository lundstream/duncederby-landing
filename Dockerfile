# syntax=docker/dockerfile:1

# ---- Build: install, test, build the static site ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Absolute origin used in Open Graph tags (og:url, og:image).
ARG SITE_URL=https://duncederby.com
ENV SITE_URL=${SITE_URL}
RUN npm test && npm run build

# ---- Serve: nginx with the built files only ----
FROM nginx:alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
