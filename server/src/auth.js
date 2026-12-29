const jwt = require("jsonwebtoken");
const { getPool } = require("./db");
const { ApiError, uuid, asyncHandler } = require("./lib");

function signToken(payload, expiresIn = "12h") {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET 未配置");
  return jwt.sign(payload, secret, { expiresIn, issuer: "sideline-booking" });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, { issuer: "sideline-booking" });
}

function signUserToken(user) {
  return signToken({ kind: "user", sub: user.id, openid: user.openid }, "30d");
}

async function findOrCreateUser({ openid, unionid = null, nickname = "微信球友" }) {
  const pool = await getPool();
  const [rows] = await pool.query("SELECT * FROM users WHERE openid = ? LIMIT 1", [openid]);
  if (rows.length) {
    await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [rows[0].id]);
    return rows[0];
  }

  const id = uuid();
  await pool.query(
    `INSERT INTO users (id, openid, unionid, nickname, last_login_at)
     VALUES (?, ?, ?, ?, NOW())`,
    [id, openid, unionid, nickname]
  );
  const [created] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
  return created[0];
}

async function userIdentity(req) {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  // 自建服务器模式：优先使用小程序 wx.login 换取的 JWT；旧云托管链路仍兼容 x-wx-openid。
  if (token) {
    let payload;
    try {
      payload = verifyToken(token);
    } catch (error) {
      throw new ApiError(401, "USER_TOKEN_INVALID", "登录已失效，请重新登录");
    }
    if (payload.kind !== "user" || !payload.sub) {
      throw new ApiError(401, "USER_TOKEN_INVALID", "登录已失效，请重新登录");
    }
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [payload.sub]);
    if (!rows.length) {
      throw new ApiError(401, "USER_TOKEN_INVALID", "登录已失效，请重新登录");
    }
    await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [rows[0].id]);
    return rows[0];
  }

  let openid = req.get("x-wx-openid");
  if (!openid && process.env.ALLOW_DEBUG_AUTH === "true") {
    openid = req.get("x-debug-openid") || "debug-openid";
  }
  if (!openid) {
    throw new ApiError(401, "WECHAT_IDENTITY_REQUIRED", "请先登录");
  }

  const unionid = req.get("x-wx-unionid") || null;
  const debugNickname = req.get("x-debug-nickname");
  return findOrCreateUser({ openid, unionid, nickname: debugNickname || "微信球友" });
}

const requireUser = asyncHandler(async (req, _res, next) => {
  req.user = await userIdentity(req);
  next();
});

function requireAdmin(req, _res, next) {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return next(new ApiError(401, "ADMIN_LOGIN_REQUIRED", "请先登录管理后台"));
  try {
    const payload = verifyToken(token);
    if (payload.kind !== "admin") throw new Error("wrong token kind");
    req.admin = payload;
    return next();
  } catch (error) {
    return next(new ApiError(401, "ADMIN_TOKEN_INVALID", "登录已失效，请重新登录"));
  }
}

module.exports = {
  signToken,
  verifyToken,
  signUserToken,
  findOrCreateUser,
  requireUser,
  requireAdmin,
};
