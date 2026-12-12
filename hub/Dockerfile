# Build context is the repo root (see docker-compose.yml): the hub serves ../overlay and ../dashboard.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data \
    OVERLAY_DIR=/app/overlay \
    DASHBOARD_DIR=/app/dashboard \
    NODE_NO_WARNINGS=1
COPY hub/package.json hub/package-lock.json hub/
RUN cd hub && npm ci --omit=dev && npm cache clean --force
COPY hub/src hub/src
COPY overlay overlay
COPY dashboard dashboard
# the dev-only preview backdrop and the demo driver are harmless but not needed on stream
RUN rm -rf overlay/dev
# create /data owned by node before declaring the volume, or Docker makes it root-owned and USER node can't write
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8787
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "hub/src/main.ts"]
