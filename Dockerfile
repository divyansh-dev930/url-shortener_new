FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir -p /data && chown node:node /data
COPY package.json ./
COPY public ./public
COPY backend ./backend
COPY service.js ./
USER node
ENV HOST=0.0.0.0 DB_FILE=/data/app.sqlite
EXPOSE 8080
CMD ["node","backend/server.ts"]
