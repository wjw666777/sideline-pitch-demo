// 管理后台 API 地址配置：
// 本机 static 调试默认请求本地 Docker API；部署到服务器后由 Nginx 同域反代 /api，因此留空。
window.SIDELINE_ADMIN_CONFIG = {
  apiBase: ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:3100"
    : "",
};
