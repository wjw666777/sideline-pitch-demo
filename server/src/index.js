require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { initDatabase, getPool } = require("./db");
const { ApiError, fail } = require("./lib");
const publicRoutes = require("./routes/public");
const userRoutes = require("./routes/user");
const adminRoutes = require("./routes/admin");

const app = express();
const port = Number(process.env.PORT || 3000);

app.disable("x-powered-by");
app.set("trust proxy", true);
app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);
const allowedOrigins = String(process.env.CORS_ORIGINS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    // 生产环境默认不放开跨域（后台与 API 同域）；如需独立后台域名，通过 CORS_ORIGINS 配置白名单。
    origin: allowedOrigins.length ? allowedOrigins : process.env.NODE_ENV !== "production",
    credentials: false,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-WX-SERVICE",
      "X-Debug-Openid",
      "X-Debug-Nickname",
    ],
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
  })
);
app.use(express.json({ limit: "6mb" }));

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "sideline-booking-api",
    version: "1.0.0",
    docs: "/api/public/health",
  });
});

app.use("/api/public", publicRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", userRoutes);

app.use((_req, _res, next) => {
  next(new ApiError(404, "NOT_FOUND", "接口不存在"));
});

app.use((error, _req, res, _next) => {
  if (error instanceof ApiError) {
    return fail(res, error.status, error.code, error.message, error.details);
  }
  console.error(error);
  return fail(res, 500, "INTERNAL_ERROR", "服务暂时不可用，请稍后重试");
});

async function start() {
  if (!process.env.JWT_SECRET) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("生产环境必须配置 JWT_SECRET");
    }
    process.env.JWT_SECRET = "local-development-only-change-me";
  }
  await initDatabase();
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`sideline-booking-api listening on 0.0.0.0:${port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      try {
        const pool = await getPool();
        await pool.end();
      } finally {
        process.exit(0);
      }
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start server", error);
    process.exit(1);
  });
}

module.exports = { app, start };
