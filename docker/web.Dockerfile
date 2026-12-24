FROM node:26.15.1-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN chown node:node /app
USER node

FROM base AS deps
COPY --chown=node:node package.json package-lock.json ./
# When a download drops, npm skips optional packages (compilers for this platform) and still reports success.
# So look for that in its log and try again. The cache keeps what was already downloaded.
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 \
    for try in 1 2 3; do \
      rm -rf /tmp/npm-logs; \
      npm ci --prefer-offline --logs-dir=/tmp/npm-logs \
        && ! grep "failed optional dependency" /tmp/npm-logs/* \
        && exit 0; \
    done; \
    echo "npm could not download every package. Check the connection and try again."; exit 1

FROM deps AS dev
COPY --chown=node:node . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM dev AS build
RUN npm run build

FROM base AS prod
ENV NODE_ENV=production HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]

# The version must match @playwright/test in package.json
FROM mcr.microsoft.com/playwright:v1.66.1-noble AS test
WORKDIR /app
RUN chown pwuser:pwuser /app
USER pwuser
COPY --chown=pwuser:pwuser package.json package-lock.json ./
RUN npm ci
COPY --chown=pwuser:pwuser . .
CMD ["npm", "test"]
