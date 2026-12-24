# server

可选的轻量静态托管服务（Express 5 + tsx，ESM），用于在生产环境下托管根目录构建产物 `dist/`（含站点页面、`/embed/goodz-viewer.es.js`、`/embed.html` 与 `/assets/`，并默认附加匿名 CORS 响应头与 `/assets` 404 保护）。

## 运行方式

```bash
# 1. 在项目根目录构建前端产物到 dist/
npm run build

# 2. 进入 server/ 安装并启动
cd server
npm install
npm start -- --port 3080
```

支持通过命令行参数（`--port` / `-p`、`--host` / `-h`）或环境变量（`PORT`、`HOST`）覆盖监听端口与地址。
