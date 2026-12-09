# Build context = this folder (dashboard_builder/)
FROM node:22-alpine AS build
RUN apk add --no-cache python3 make g++
WORKDIR /src
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci
COPY web ./web
RUN cd web && npx ng build
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci
COPY server ./server
RUN cd server && npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
COPY --from=build /src/server/node_modules ./node_modules
COPY --from=build /src/server/dist ./dist
COPY --from=build /src/server/package.json ./package.json
COPY --from=build /src/web/dist/web/browser /app/web
ENV WEB_DIR=/app/web \
    BUILDER_DB=/data/builder.db \
    PORT=8099
EXPOSE 8099
CMD ["node", "dist/index.js"]
