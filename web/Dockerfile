# 開発用イメージです。本番配布用のビルドは含めていません。
FROM node:22-alpine

WORKDIR /app/web

COPY web/package.json ./
RUN npm install

COPY shared /app/shared
COPY web ./

EXPOSE 5173

CMD ["npm", "run", "dev"]
