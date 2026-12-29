const config = require("../config/index");

const TOKEN_KEY = "sideline_user_token";
let loginPromise = null;

function shouldUseCloud() {
  return config.apiMode === "cloud" && Boolean(config.cloudEnvId);
}

function httpBaseUrl() {
  const base = config.apiMode === "http" ? config.apiBaseUrl || config.localBaseUrl : config.localBaseUrl;
  return String(base || "").replace(/\/+$/, "");
}

function getToken() {
  try {
    return wx.getStorageSync(TOKEN_KEY) || "";
  } catch (error) {
    return "";
  }
}

function saveToken(token) {
  try {
    if (token) wx.setStorageSync(TOKEN_KEY, token);
    else wx.removeStorageSync(TOKEN_KEY);
  } catch (error) {
    // 存储失败时仍可继续使用内存态登录流程
  }
}

function parseResponse(response) {
  const body = response.data || {};
  if (response.statusCode >= 200 && response.statusCode < 300 && body.ok) {
    return body.data;
  }
  const error = new Error((body.error && body.error.message) || `请求失败（${response.statusCode}）`);
  error.code = body.error && body.error.code;
  error.statusCode = response.statusCode;
  throw error;
}

function needsUserAuth(path) {
  return !path.startsWith("/public/") && !path.startsWith("/auth/");
}

function loginByWechat() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(result) {
        const code = result && result.code;
        if (!code) {
          reject(new Error("微信登录失败，请重试"));
          return;
        }
        wx.request({
          url: `${httpBaseUrl()}/api/auth/wx-login`,
          method: "POST",
          data: { code },
          header: { "Content-Type": "application/json" },
          success(response) {
            try {
              const data = parseResponse(response);
              saveToken(data.token);
              resolve(data);
            } catch (error) {
              reject(error);
            }
          },
          fail() {
            reject(new Error("网络请求失败，请稍后重试"));
          },
        });
      },
      fail() {
        reject(new Error("微信登录失败，请重试"));
      },
    });
  });
}

// 保证已有用户 token；并发请求共享同一次 wx.login，避免重复换 code。
function ensureLogin(force = false) {
  if (!force && getToken()) return Promise.resolve(getToken());
  if (!loginPromise) {
    if (force) saveToken("");
    loginPromise = loginByWechat()
      .then((data) => {
        loginPromise = null;
        return data.token;
      })
      .catch((error) => {
        loginPromise = null;
        throw error;
      });
  }
  return loginPromise;
}

function cloudRequest(path, options) {
  const method = options.method || "GET";
  const data = options.data || {};
  const header = {
    "Content-Type": "application/json",
    ...(options.header || {}),
  };
  return new Promise((resolve, reject) => {
    wx.cloud.callContainer({
      config: { env: config.cloudEnvId },
      path: `/api${path}`,
      method,
      data,
      header: {
        "X-WX-SERVICE": config.serviceName,
        ...header,
      },
      success: (response) => {
        try {
          resolve(parseResponse(response));
        } catch (error) {
          reject(error);
        }
      },
      fail: reject,
    });
  });
}

function httpRequest(path, options, allowRetry) {
  const method = options.method || "GET";
  const data = options.data || {};
  const header = {
    "Content-Type": "application/json",
    ...(options.header || {}),
  };
  const token = getToken();
  if (token) header.Authorization = `Bearer ${token}`;
  if (config.debugOpenid) header["X-Debug-Openid"] = config.debugOpenid;

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${httpBaseUrl()}/api${path}`,
      method,
      data,
      header,
      success: (response) => {
        try {
          resolve(parseResponse(response));
        } catch (error) {
          if (allowRetry && error.statusCode === 401 && needsUserAuth(path) && token) {
            saveToken("");
            ensureLogin(true)
              .then(() => httpRequest(path, options, false))
              .then(resolve, reject);
            return;
          }
          reject(error);
        }
      },
      fail: (error) => reject(new Error(error.errMsg || "网络请求失败")),
    });
  });
}

function request(path, options = {}) {
  if (shouldUseCloud()) {
    return cloudRequest(path, options);
  }
  if (needsUserAuth(path) && config.wxLogin !== false) {
    return ensureLogin().then(() => httpRequest(path, options, true));
  }
  return httpRequest(path, options, false);
}

function get(path, data, options = {}) {
  return request(path, { ...options, data, method: "GET" });
}

function post(path, data, options = {}) {
  return request(path, { ...options, data, method: "POST" });
}

function patch(path, data, options = {}) {
  return request(path, { ...options, data, method: "PATCH" });
}

module.exports = {
  request,
  get,
  post,
  patch,
  ensureLogin,
};
