# For hosts that run containers. Mount a persistent disk at /data. If the host puts a proxy in front, also set TRUST_PROXY=1.
FROM node:24-slim
WORKDIR /app
COPY *.js *.css *.html *.webmanifest ./
COPY fonts fonts
COPY assets assets
ENV HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
EXPOSE 3000
CMD ["node", "server.js"]
