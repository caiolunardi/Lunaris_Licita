# F11E — conteiner unico do migrador local Lunaris Licita.
# Imagem contem SOMENTE dependencias fixadas; o codigo vem do commit Git
# montado somente-leitura em /repo e clonado em /work no inicio de cada execucao.
FROM node:24.18.0-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false \
    WRANGLER_SEND_METRICS=false \
    CI=true

RUN apt-get update \
 && apt-get install -y --no-install-recommends git python3 python3-openpyxl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && git config --system --add safe.directory '*'

WORKDIR /opt/deps/root
COPY docker/migrador/package.json docker/migrador/package-lock.json ./
RUN npm ci --no-audit --no-fund

WORKDIR /opt/deps/ui
COPY web/ui/package.json web/ui/package-lock.json ./
# web/ui/package-lock.json (gerado no Windows) nao lista os binarios opcionais
# @esbuild/* 0.28.2 de Linux: 'npm ci' falha. 'npm install' respeita as versoes
# travadas e acrescenta somente os opcionais da plataforma (sem gravar o lock).
RUN npm install --no-audit --no-fund --no-save && npm ls vite vitest typescript wrangler --depth=0

COPY tools/f11e/bootstrap.mjs /opt/f11e/bootstrap.mjs
RUN mkdir -p /dados /work /saida \
 && chown -R node:node /dados /work /saida

ENV LICITA_PYTHON=/usr/bin/python3 \
    F11E_DEPS_ROOT=/opt/deps/root \
    F11E_DEPS_UI=/opt/deps/ui \
    F11E_IN_CONTAINER=1

USER node
WORKDIR /work
ENTRYPOINT ["node", "/opt/f11e/bootstrap.mjs"]
CMD ["ajuda"]
