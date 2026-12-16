# 边线·足球公园订场系统

单场馆足球场订场系统，包含原生微信小程序、微信云托管独立容器后端、MySQL 数据库，以及保留的 HTML 交互 Demo。

## 当前能力

- 原生微信小程序：首页今日空场入口、固定两小时场次、11 块球场对垒卡片、半场/全场、球队资料、约球加入、整箱饮品、模拟支付、订单列表、入场二维码和个人资料。
- 独立 Web 运营后台：经营看板、订单处理、排期、场地、饮品、场馆、用户和预约规则；部署在单独 Render 地址，不进入小程序包。
- 独立容器后端：Node.js + Express，可由微信云托管部署。
- MySQL：场馆、11 块场地、时段库存、饮品、饮品库存、订单、订单饮品、退款、用户和配置数据。
- 并发控制：下单事务使用 `SELECT ... FOR UPDATE` 和唯一约束，防止同一时段重复售出。
- 微信身份：通过 `wx.cloud.callContainer` 调用后端，服务端读取 `x-wx-openid`。
- 后台认证：管理员账号密码 + JWT。
- 兼容旧版 Web Demo：`index.html`、`user/`、`admin/`。

## 技术架构

```text
微信小程序
   │ wx.cloud.callContainer
   ▼
微信云托管 sideline-booking-api
   │ 同环境内网
   ▼
微信云托管 MySQL
```

## 本地运行

需要 Docker Desktop：

```bash
docker compose up -d --build
```

本地 API：`http://127.0.0.1:3100`

健康检查：

```bash
curl http://127.0.0.1:3100/api/public/health
```

使用微信开发者工具打开 `miniprogram/`。当前 `cloudEnvId` 为空时，小程序会自动使用本地 API。

本地请求通过 `X-Debug-Openid` 模拟微信身份；`ALLOW_DEBUG_AUTH` 只能用于开发环境。

本地后台账号：`admin / 123456`。生产环境必须更换。

## 测试

后端语法检查：

```bash
cd server
npm run check
```

真实 MySQL 集成测试：

```bash
docker compose up -d
cd server
npm run test:integration
```

测试覆盖场馆查询、订单锁定、模拟支付、退款申请、后台审核、库存释放以及两个用户并发抢同一时段时只有一单成功。

小程序页面编译测试：

```bash
npm install --prefix /private/tmp/sideline-wx-auto miniprogram-automator@0.13.0
NODE_PATH=/private/tmp/sideline-wx-auto/node_modules node tests/miniprogram-pages.cjs
```

## 项目结构

```text
.
├── miniprogram/
│   ├── pages/                # 仅用户端小程序页面
│   ├── custom-tab-bar/       # 自定义底部导航
│   ├── config/index.js       # 云环境与服务配置
│   └── utils/api.js          # callContainer / HTTP API 客户端
├── admin-web/                # 独立部署到 Render 的运营后台静态站点
├── server/
│   ├── src/routes/public.js  # 场馆与排期接口
│   ├── src/routes/user.js    # 微信身份与订单接口
│   ├── src/routes/admin.js   # 运营后台接口
│   ├── src/db.js             # MySQL 表结构与初始化
│   └── Dockerfile
├── docker-compose.yml        # 本地 MySQL + API
├── PRODUCT_REQUIREMENTS.md
└── docs/WECHAT_CLOUD_DEPLOYMENT.md
```

## 当前上线边界

- 微信身份已使用云托管可信请求头实现。
- 当前支付为开发环境模拟支付。
- 正式微信支付仍需商户号、支付证书、回调和 `wx.requestPayment`。
- 正式发布前需要真实小程序 AppID、云托管环境 ID、MySQL 和管理员密钥。

部署步骤见 [微信云托管部署说明](docs/WECHAT_CLOUD_DEPLOYMENT.md)。
