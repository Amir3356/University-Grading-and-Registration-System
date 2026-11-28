# syntax=docker/dockerfile:1
# complaint-service
#
# Build context: this folder. The shared library comes from a named build context:
#   shared = server/shared
# Build with Docker Compose (see docker-compose.yml) or:
#   docker build --build-context shared=../../shared -t ugs/complaint-service .

FROM node:24-alpine AS deps
WORKDIR /app
COPY --from=shared . ./shared
WORKDIR /app/services/complaint-service
COPY package.json ./
# --install-links copies the local @ugs/* packages into node_modules (no symlinks in the image)
RUN npm install --omit=dev --install-links --no-audit --no-fund

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/services/complaint-service
COPY --from=deps /app/services/complaint-service/node_modules ./node_modules
COPY . .
USER node
EXPOSE 5006
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.COMPLAINT_SERVICE_PORT||5006)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# RUN_MIGRATIONS=true applies this service's migrations before starting
CMD ["sh", "-c", "if [ \"$RUN_MIGRATIONS\" = \"true\" ]; then npm run migrate; fi && exec node server.js"]
