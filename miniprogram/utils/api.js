const config = require("../config/index");

const ADMIN_TOKEN_KEY = "sideline_admin_token";

function shouldUseCloud() {
  return config.apiMode === "cloud" && Boolean(config.cloudEnvId);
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

function request(path, options = {}) {
  const method = options.method || "GET";
  const data = options.data || {};
  const header = {
    "Content-Type": "application/json",
    ...(options.header || {}),
  };

  if (options.admin) {
    const token = wx.getStorageSync(ADMIN_TOKEN_KEY);
    if (token) header.Authorization = `Bearer ${token}`;
  }

  return new Promise((resolve, reject) => {
    if (shouldUseCloud()) {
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
      return;
    }

    wx.request({
      url: `${config.localBaseUrl}/api${path}`,
      method,
      data,
      header: {
        "X-Debug-Openid": config.debugOpenid,
        ...header,
      },
      success: (response) => {
        try {
          resolve(parseResponse(response));
        } catch (error) {
          reject(error);
        }
      },
      fail: (error) => reject(new Error(error.errMsg || "网络请求失败")),
    });
  });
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

function saveAdminSession(session) {
  wx.setStorageSync(ADMIN_TOKEN_KEY, session.token);
  wx.setStorageSync("sideline_admin_profile", session.admin);
}

function adminProfile() {
  return wx.getStorageSync("sideline_admin_profile") || null;
}

function clearAdminSession() {
  wx.removeStorageSync(ADMIN_TOKEN_KEY);
  wx.removeStorageSync("sideline_admin_profile");
}

module.exports = {
  ADMIN_TOKEN_KEY,
  request,
  get,
  post,
  patch,
  saveAdminSession,
  adminProfile,
  clearAdminSession,
};
