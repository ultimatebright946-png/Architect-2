FROM node:22-slim
# git: needed by Baileys' libsignal dependency | ffmpeg: stickers/gifs/audio | yt-dlp: .play/.ytmp4
RUN apt-get update && apt-get install -y --no-install-recommends git ffmpeg python3 python-is-python3 curl ca-certificates \
 && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
 && chmod a+rx /usr/local/bin/yt-dlp && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# yt-dlp is already installed above; stop the npm package re-downloading it
ENV YOUTUBE_DL_SKIP_DOWNLOAD=true YOUTUBE_DL_SKIP_PYTHON_CHECK=1
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi
COPY . .
ENV NODE_ENV=production
CMD ["node", "src/main.js"]
