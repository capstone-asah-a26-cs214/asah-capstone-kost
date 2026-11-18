# kost-web image for Cloud Run, built by Cloud Build (Docker is not installed
# on the developer laptop). design.md, "Dasar deploy"; requirements 20.1-20.4.
#
# - Dependencies, sharp included, are installed inside the build with npm ci,
#   so native binaries match this Linux image. node_modules from a developer
#   machine is never copied in: .dockerignore leaves it out of the context.
# - The final stage holds only the standalone output, .next/static, and public
#   (once it exists). No .env file, no key file, no emulator variable.

FROM node:24.16.0-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:24.16.0-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build reads no configuration and needs no credentials (design.md).
RUN npm run build

FROM node:24.16.0-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=8080
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# Fails the build here, not at the first photo upload, when sharp or libvips
# did not make it into the standalone output.
RUN node -e "require('sharp')({create:{width:8,height:8,channels:3,background:'#000'}}).jpeg().toBuffer().then((b)=>console.log('sharp ok',b.length))"
USER node
EXPOSE 8080
CMD ["node", "server.js"]
