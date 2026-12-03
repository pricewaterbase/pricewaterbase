FROM node:22-slim

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml* bun.lock* ./
RUN pnpm install --no-frozen-lockfile --config.strict-dep-builds=false

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["node", "dist/cli.js", "start", "--port", "3000", "--host", "0.0.0.0", "--engine", "pgmem"]
