FROM node:24-alpine
WORKDIR /app
RUN chown node /app
USER node
COPY --chown=node:node package*.json ./
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
CMD ["npm","run","dev","--","--host","0.0.0.0","--strictPort"]
