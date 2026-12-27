FROM node:22-alpine
# su-exec: nach dem Setzen der Rechte ohne Root-Rechte weiterlaufen.
# ffmpeg: misst die Lautstärke für den optionalen Ausgleich (LOUDNESS).
RUN apk add --no-cache su-exec ffmpeg
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.js texts.js docker-entrypoint.sh ./
COPY public ./public
ENV NODE_ENV=production PORT=3080 DATA_DIR=/data
EXPOSE 3080
# Startet als root, setzt die Rechte auf /data und wechselt dann zu PUID:PGID
# (Standard 1000:1000). Über sh aufgerufen, damit ein beim Kopieren verlorenes
# Ausführungsrecht keine Rolle spielt.
ENTRYPOINT ["/bin/sh", "/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
