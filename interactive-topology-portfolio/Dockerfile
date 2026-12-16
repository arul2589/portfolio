# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Builds the site and writes server/defaults.json (the content the site ships with).
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
USER root
# One image, two jobs: nginx serves the site, and the same image can run the small admin server
# (see compose.yml). Node is only used by the admin service.
RUN apk add --no-cache nodejs \
 && mkdir -p /data /srv-admin \
 && chown 101:101 /data
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY --from=build /app/server /srv-admin
RUN rm -rf /srv-admin/test
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
