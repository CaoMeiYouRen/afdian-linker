# 固定 Node 26.15.1 + Alpine 3.23 基线（与同组织下游 caomei-auth 对齐，避免 :latest 漂移；升级时同步核对 CI/运行镜像）
# Docker Hub 可达后再补充不可变 digest 钉定；本地验证可通过 build-arg 使用已缓存等价基础镜像
ARG NODE_IMAGE=caomeiyouren/alpine-nodejs:26.15.1-alpine3.23
ARG RUNTIME_IMAGE=caomeiyouren/alpine-nodejs-minimize:26.15.1-alpine3.23

FROM ${NODE_IMAGE} AS nodejs

FROM ${RUNTIME_IMAGE} AS runtime

# 阶段一：构建阶段
FROM nodejs AS builder

WORKDIR /app

ENV CI=true
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml /app/

# 固定基础镜像已内置 pnpm 11；直接使用镜像内 pnpm，避免构建期 npm 全局安装与额外网络请求
RUN pnpm i --frozen-lockfile

COPY . /app

RUN pnpm run build

# 阶段二：缩小阶段
FROM nodejs AS docker-minifier

WORKDIR /app

COPY --from=builder /app/.output ./.output
# COPY --from=builder /app/.output/public ./.output/public
# COPY --from=builder /app/node_modules ./node_modules

# 阶段三：生产阶段
FROM runtime

ENV NODE_ENV=production

WORKDIR /app

COPY --from=docker-minifier --chown=1000:1000 /app /app

EXPOSE 3000

# 使用数字 UID/GID（基础 node 镜像约定 1000:1000；runtime 最小镜像亦兼容数字用户）以非 root 运行
USER 1000:1000

# 容器级健康检查：/api/health 不依赖数据库；PORT 可通过运行时环境覆盖
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q -T 3 -O /dev/null http://127.0.0.1:${PORT:-3000}/api/health || exit 1

CMD ["node", ".output/server/index.mjs"]
