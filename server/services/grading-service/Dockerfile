# syntax=docker/dockerfile:1
# grading-service
#
# Build context: this folder. The shared library comes from a named build context:
#   shared = server/shared
#   seed   = server/seed     (used by POST /system/reset-demo-data)
# Build with Docker Compose (see docker-compose.yml) or:
#   docker build --build-context shared=../../shared --build-context seed=../../seed -t ugs/grading-service .

FROM node:24-alpine AS deps
WORKDIR /app
COPY --from=shared . ./shared
COPY --from=seed . ./seed
WORKDIR /app/services/grading-service
COPY package.json ./
# --install-links copies the local @ugs/* packages into node_modules (no symlinks in the image)
RUN npm install --omit=dev --install-links --no-audit --no-fund

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/services/grading-service
COPY --from=deps /app/services/grading-service/node_modules ./node_modules
COPY . .
USER node
EXPOSE 5004
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.GRADING_SERVICE_PORT||5004)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# RUN_MIGRATIONS=true applies this service's migrations before starting
CMD ["sh", "-c", "if [ \"$RUN_MIGRATIONS\" = \"true\" ]; then npm run migrate; fi && exec node server.js"]
