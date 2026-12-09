FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production DATABASE_PATH=/data/expense.sqlite
RUN mkdir -p /data && chown node:node /data /app
USER node
EXPOSE 3000
CMD ["npm", "start"]
