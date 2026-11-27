# R158 — homologação local isolada do Lunaris Licita (notificações).
# Imagem com SOMENTE dependências fixadas. O código vem do commit Git montado
# somente-leitura em /repo e é clonado em /work a cada execução.
# Sem volumes de dados, sem segredos, sem rede em tempo de execução (compose).
FROM node:24.18.0-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false \
    WRANGLER_SEND_METRICS=false \
    CI=true \
    TZ=UTC

RUN apt-get update \
 && apt-get install -y --no-install-recommends git python3 ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && git config --system --add safe.directory '*'

# Mesmas versões fixadas do conteiner F11E (miniflare 4.20260730.0, wrangler 4.135.0).
WORKDIR /opt/deps/root
COPY docker/migrador/package.json docker/migrador/package-lock.json ./
RUN npm ci --no-audit --no-fund

WORKDIR /opt/deps/ui
COPY web/ui/package.json web/ui/package-lock.json ./
RUN npm install --no-audit --no-fund --no-save && npm ls vite vitest typescript wrangler --depth=0

COPY tools/r158/homologacao-docker.mjs /opt/r158/homologacao-docker.mjs
RUN mkdir -p /work /saida && chown -R node:node /work /saida
ENV LICITA_PYTHON=/usr/bin/python3
USER node
WORKDIR /work
ENTRYPOINT ["node", "/opt/r158/homologacao-docker.mjs"]
