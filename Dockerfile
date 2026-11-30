# ---- Stage 1: build the React frontend ------------------------------------
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

# ---- Stage 2: Node + Express backend serving the built frontend -----------
FROM node:20-alpine
# ffmpeg is required to normalise browser audio (webm -> 16kHz PCM WAV) for
# Wispr Flow transcription. It is not used when no Wispr key is configured.
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm ci --no-audit --no-fund
COPY server/ ./server/
COPY --from=client-build /app/client/dist ./client/dist

ENV NODE_ENV=production \
    PORT=3000 \
    CLIENT_ORIGIN=http://localhost:3000

EXPOSE 3000
CMD ["node", "server/src/index.js"]
