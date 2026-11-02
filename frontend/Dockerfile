FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
EXPOSE 5173
CMD ["sh", "-c", "npm ci --no-audit --no-fund && npm run dev"]
