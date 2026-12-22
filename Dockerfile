FROM node:22-alpine

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --prefix backend

COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN npm ci --prefix frontend

COPY backend ./backend
COPY frontend ./frontend

RUN npx --prefix backend prisma generate --config backend/prisma.config.ts && npm run build --prefix frontend

EXPOSE 3000

CMD ["npm", "--prefix", "backend", "run", "start:prod"]
