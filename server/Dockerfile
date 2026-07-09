# 開発用イメージです。本番配布用のビルドは含めていません。
FROM node:22-alpine

WORKDIR /app/server

# 依存だけ先にコピーする。src の変更でこの層のキャッシュを壊さないため。
COPY server/package.json ./
RUN npm install

COPY shared /app/shared
COPY server ./

EXPOSE 3000

CMD ["npm", "run", "dev"]
