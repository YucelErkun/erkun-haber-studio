# İnternette barındırmak için (Render, Railway, Fly.io ya da kendi sunucunuz).
# EHS_PASSWORD ortam değişkeniyle giriş parolası verin.
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV HOST=0.0.0.0 PORT=8080 EHS_DATA=/app/data NODE_ENV=production
EXPOSE 8080
CMD ["node", "server/index.js"]
