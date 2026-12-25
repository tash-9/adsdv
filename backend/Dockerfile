FROM node:22-alpine
WORKDIR /app
COPY backend/package.json backend/package-lock.json* ./backend/
COPY ml ./ml
WORKDIR /app/backend
RUN npm install
COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY backend/test ./test
RUN npm run build
ENV PORT=8000
EXPOSE 8000
CMD ["node", "dist/backend/src/main.js"]
