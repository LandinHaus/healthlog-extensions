# Build stage: pnpm from its lockfile, as CI installs it.
FROM docker.io/library/node:26.14.0-trixie-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS build
WORKDIR /src
COPY .github/pnpm/package.json .github/pnpm/package-lock.json .github/pnpm/
RUN npm ci --prefix .github/pnpm --ignore-scripts
ENV PATH=/src/.github/pnpm/node_modules/.bin:$PATH
COPY . .
RUN pnpm install --frozen-lockfile --filter @ownpulse/server... \
  && pnpm --filter @ownpulse/server... build \
  && pnpm --filter @ownpulse/server deploy --prod /out

# Runtime stage: distroless, non-root user 65532, no shell.
FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:077050cf9333a4f9e51239fa2d51edb4cb1d31047eb23bfc428a2b33218ddb98
LABEL org.opencontainers.image.source=https://github.com/LandinHaus/ownpulse
LABEL org.opencontainers.image.licenses=AGPL-3.0-or-later
WORKDIR /app
COPY --from=build /out .
# All interfaces inside the container network; only the proxy container reaches it.
ENV HOST=0.0.0.0 NODE_ENV=production
EXPOSE 3000
CMD ["dist/main.js"]
