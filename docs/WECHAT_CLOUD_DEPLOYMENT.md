# 微信云托管部署说明

## 1. 部署前准备

需要：

- 小程序 AppID。
- 微信云托管环境 ID。
- 微信云托管管理员生成的 CLI 密钥。
- 云托管 MySQL 数据库。
- 长期随机 `JWT_SECRET`。

不要把 AppSecret、数据库密码、CLI 密钥或 JWT 密钥提交到 Git。

## 2. 创建 MySQL

1. 在微信云托管控制台进入当前环境的 MySQL。
2. 开通 MySQL 5.7 或 8.0。
3. 创建业务数据库和专用账号。
4. 记录内网地址、端口、账号和密码。
5. 建议生产环境关闭自动暂停，或保留后端的冷启动重试逻辑。

后端会自动创建业务表，并在首次启动时写入场馆、场地、管理员和初始预约规则。

## 3. 创建后端服务

```bash
npm install -g @wxcloud/cli
wxcloud login --appId 你的小程序AppID --privateKey 你的CLI密钥
wxcloud env:list --json
wxcloud service:create --envId 云托管环境ID --serviceName sideline-booking-api
```

## 4. 配置环境变量

在云托管控制台的服务设置中配置：

```text
NODE_ENV=production
PORT=3000
WX_CLOUD_ENV_ID=云托管环境ID
WX_CLOUD_SERVICE_NAME=sideline-booking-api

MYSQL_ADDRESS=MySQL内网IP:端口
MYSQL_USERNAME=业务账号
MYSQL_PASSWORD=数据库密码
MYSQL_DATABASE=sideline_booking

JWT_SECRET=至少32位随机字符串
ADMIN_USERNAME=管理员账号
ADMIN_PASSWORD=高强度管理员密码

ALLOW_DEBUG_AUTH=false
ENABLE_MOCK_PAYMENT=false
```

数据库密码和管理密钥应通过控制台或 CI 密钥配置，不要公开在命令历史中。

## 5. 部署容器

在仓库根目录执行：

```bash
wxcloud run:deploy \
  --targetDir=./server \
  --dockerfile=Dockerfile \
  --containerPort=3000 \
  --envId 云托管环境ID \
  --serviceName sideline-booking-api \
  --releaseType=FULL
```

部署完成后确认服务日志出现：

```text
sideline-booking-api listening on 0.0.0.0:3000
```

并调用健康检查接口确认 MySQL 可用。

## 6. 配置小程序

修改 `miniprogram/config/index.js`：

```js
module.exports = {
  apiMode: "cloud",
  cloudEnvId: "你的云托管环境ID",
  serviceName: "sideline-booking-api",
  localBaseUrl: "http://127.0.0.1:3100",
  debugOpenid: "wx-debug-user-001",
  paymentMode: "mock",
};
```

修改 `miniprogram/project.config.json` 中的 AppID：

```json
{
  "appid": "真实小程序AppID"
}
```

小程序通过 `wx.cloud.callContainer` 调用后端。服务端从 `x-wx-openid` 获取微信可信身份。

## 7. 在微信开发者工具中验证

1. 使用真实 AppID 打开 `miniprogram/`。
2. 编译首页，确认场馆和未来 7 天日期加载成功。
3. 进入订场页，确认时段来自云托管 MySQL。
4. 创建订单，确认后台能看到待支付订单。
5. 完成模拟支付，确认时段变为已预订。
6. 申请退款并在独立运营后台审核，确认时段重新开放。
7. 打开部署在 Render 的独立运营后台地址，使用生产管理员账号登录；小程序包内不再包含后台页面。

## 8. 接入正式微信支付

当前 `POST /api/orders/:id/pay-mock` 只用于开发演示。正式支付需要：

1. 配置微信支付商户号和 API v3 密钥。
2. 在云托管中安全保存商户私钥和证书。
3. 服务端创建预支付订单并返回 `wx.requestPayment` 参数。
4. 小程序调用 `wx.requestPayment`。
5. 服务端验证支付回调签名并保证回调幂等。
6. 只有回调验证通过后，订单才能从待支付变为待使用。

支付成功不能仅依赖小程序端主动上报。

## 9. 上线检查

- `ALLOW_DEBUG_AUTH=false`。
- `JWT_SECRET` 足够随机且未提交到 Git。
- 管理员默认密码已更换。
- MySQL 仅使用内网地址。
- 数据库账号遵循最小权限原则。
- 未开放 MySQL 外网地址。
- 已配置真实微信支付回调。
- 已设置日志告警、资源告警和数据备份。
- 已完成隐私政策、用户协议和必要备案。
