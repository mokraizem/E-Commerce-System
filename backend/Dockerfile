FROM node:26.15.1-alpine AS base
WORKDIR /app
ENV MEDUSA_DISABLE_TELEMETRY=true MERCUR_DISABLE_TELEMETRY=true DO_NOT_TRACK=1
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
# The volume for uploaded photos takes its owner from here.
RUN mkdir -p static
EXPOSE 9000
CMD ["npm", "run", "dev"]

FROM deps AS build
COPY --chown=node:node . .
RUN npx medusa build && npm prune --omit=dev

# The live backend on Vercel.
FROM base AS live
ENV NODE_ENV=production PORT=80
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.medusa/server ./
COPY --from=build --chown=node:node /app/emails ./emails
COPY --from=build --chown=node:node /app/live.mjs /app/accounts.mjs ./
COPY --from=build --chown=node:node /app/sample ./sample
RUN mkdir -p static
EXPOSE 80
CMD ["node", "live.mjs"]
