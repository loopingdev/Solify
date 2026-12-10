FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
EXPOSE 4400
ENV PORT=4400
CMD ["node", "src/server.mjs"]
