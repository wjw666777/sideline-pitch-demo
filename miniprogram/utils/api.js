const config = require("../config/index");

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

module.exports = {
  request,
  get,
  post,
  patch,
};
