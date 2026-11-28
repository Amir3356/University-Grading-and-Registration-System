# syntax=docker/dockerfile:1
# UGS api-gateway Node app (runs behind nginx, see Dockerfile.nginx).
#
#   docker build -t ugs/api-gateway .

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json app.js server.js ./
COPY config ./config
COPY routes ./routes
COPY controllers ./controllers
COPY middleware ./middleware
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.API_GATEWAY_PORT||4000)+'/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
