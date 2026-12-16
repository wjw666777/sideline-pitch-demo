# 边线·足球公园订场项目交接文档

> 交接基线：`master` 分支，代码基线提交 `ef616fe`  
> 更新时间：2026-12-16  
> GitHub：`https://github.com/wjw666777/sideline-pitch-demo.git`

## 1. 一页概览

这是一个单场馆足球场订场项目，目标形态是：

```text
原生微信小程序用户端
        │
        ▼
微信云托管独立容器后端（Node.js + Express）
        │
        ▼
MySQL 数据库

独立 Web 运营后台（浏览器访问，不进入小程序包）
```

当前状态：

- 产品 Demo、小程序用户端主要页面、云托管后端源码、独立 Web 后台 Demo 均已完成。
- 本地 MySQL 下的后端集成测试已通过。
- 微信开发者工具中已实际编译并检查首页、订场、约球加入、确认订单、全场切换、订单列表、订单详情、个人中心。
- Render 上已有两个静态 Demo 地址，但它们都还没有连接真实线上数据库。
- 真实微信云托管环境、真实支付、真实运营后台尚未上线。

一句话结论：

> 核心业务代码和演示流程已经具备，但距离“正式交付给真实用户使用”还缺云环境部署、真实支付、真实后台接线、真机验收和微信审核发布。

---

## 2. 已完成的工作

### 2.1 Web 用户端 Demo

位置：`user/`、`assets/user.js`、`assets/user.css`、`assets/data.js`

已完成：

- 单场馆首页，突出“今日可订”和主入口“点击此处开始选择场次”。
- 首页球场电话、配套服务、夜场和评价区。
- 时间优先选场：先选日期和两小时时段，再选 11 块球场。
- 球场卡片采用足球场对垒样式，展示空场、约球、满场、关闭状态。
- 约球卡片展示已预订球队和“你的球队”席位。
- 确认订单页重新排版，支持半场/全场、球队资料、水平、球衣颜色、人数和客队联系人。
- 已占半场的场次不再显示半场/全场切换，只显示剩余半场固定价格。
- 饮品仅展示置顶饮品；初始化数据为矿泉水，整箱 ¥20/箱，24 瓶/箱。
- 后台支持饮料置顶数量配置和上传饮品图片的本地交互。
- 订单、退款、支付、入场凭证、个人中心等 Demo 流程。

### 2.2 原生微信小程序

位置：`miniprogram/`

当前页面只有用户端 9 个页面：

```text
pages/index/index
pages/booking/booking
pages/confirm/confirm
pages/payment/payment
pages/success/success
pages/orders/orders
pages/order-detail/order-detail
pages/profile/profile
pages/login/login
```

已完成：

- 首页与 Web Demo 对齐：自定义品牌顶栏、首屏比例、主入口、电话、配套线框图标、夜场、评价。
- 订场页：日期、固定两小时时段、11 块球场、动态人数统计、深绿色足球场对垒卡片。
- 半场/全场预订。
- 空场/约球/满场/关闭状态。
- 约球加入：显示已预订球队信息，进入确认页后固定剩余半场价格。
- 确认订单：主队、客队、球队水平、球衣颜色、人数、客队联系人、备注。
- 主队和客队球衣选择逻辑已修复。
- 饮品只展示置顶饮品，前台按箱购买，默认矿泉水 ¥20/箱。
- 模拟支付、订单状态、退款申请、订单详情。
- 订单详情展示预订方式、球队水平和球衣信息。
- 底部自定义 TabBar 已改为可点击按钮组件。
- 小程序内全部后台页面、后台入口、后台导航组件及管理员 Token 逻辑已删除。

注意：

- 当前小程序支付仍是模拟支付。
- 当前小程序配置仍是开发配置：
  - `miniprogram/project.config.json` 中 `appid` 为 `touristappid`。
  - `miniprogram/config/index.js` 中 `cloudEnvId` 为空。
  - `cloudEnvId` 为空时，小程序会退回请求本地 `http://127.0.0.1:3100`，真实手机无法直接使用。

### 2.3 云托管后端

位置：`server/`

技术栈：

- Node.js 22
- Express
- MySQL 8
- JWT 管理员认证
- 微信云托管可信请求头 `x-wx-openid`

已完成：

- 11 块七人制场地初始化：
  - A1–A4：横场
  - B1–B3：横场
  - C1–C4：竖场
  - 统一 `50m × 30m`、14 人/队。
- 固定两小时场次及价格。
- 订单模式 `half` / `full`。
- 订单球队资料 `teams_json`。
- 半场占 1 个单位，全场占 2 个单位。
- 一个时段允许两支不同订单各占半场。
- 并发下单使用事务和 `SELECT ... FOR UPDATE` 锁住时段。
- 旧数据库自动迁移：
  - 增加订单模式、球队 JSON、饮品图片等字段。
  - 移除 `order_slots.slot_id` 唯一限制，允许两个半场订单。
  - 修正场地方向和默认数据。
- 整箱饮品库存扣减与订单取消/退款后的库存恢复。
- 模拟支付、取消订单、申请退款、后台审核退款。
- 旧版按小时接口仍保留兼容，小程序已改用新的 `/api/public/booking-board`。

### 2.4 独立 Web 运营后台

位置：`admin-web/`

已完成：

- 后台目录独立于小程序。
- 可单独作为静态站点部署到 Render。
- 页面包含运营总览、订单、排期、场地、饮品、场馆、用户和预约设置。
- 后台里的用户端跳转已指向主 Demo 用户端。

重要限制：

- 当前 `admin-web/assets/admin.js` 和 `admin-web/assets/data.js` 仍使用浏览器 `localStorage` 的本地演示数据。
- 它还没有接入 `server/src/routes/admin.js` 提供的真实管理员 API。
- 因此当前独立后台地址是“后台界面 Demo”，不是正式运营后台。

### 2.5 已完成的测试

已通过：

- 后端语法检查：`cd server && npm run check`
- 后端单元测试：`cd server && npm test`，当前 7 项通过
- 本地 MySQL 真实集成测试：`cd server && npm run test:integration`
  - 半场下单
  - 第二支球队加入约球
  - 满场拦截
  - 全场双球队
  - 客户端按瓶请求被拒绝
  - 整箱矿泉水库存扣减与退款恢复
  - 退款审核释放时段
  - 并发抢场只有一单成功
- 微信开发者工具实际编译检查：
  - 首页
  - 订场页
  - 约球状态
  - 加入约球后的确认页
  - 半场/全场切换
  - 球队水平与球衣颜色切换
  - 订单列表与订单详情
  - 个人中心

---

## 3. 当前线上状态

| 项目 | 地址/位置 | 当前状态 |
| --- | --- | --- |
| GitHub 仓库 | `https://github.com/wjw666777/sideline-pitch-demo` | `master` 已推送 |
| 用户端 Web Demo | `https://sideline-pitch-demo.onrender.com/user/` | 可访问，静态 Demo |
| 后台界面 Demo | `https://sideline-admin-demo.onrender.com/` | 可访问，静态 Demo，本地存储数据 |
| 小程序源码 | `miniprogram/` | 主要功能完成，未正式发布 |
| 小程序后端源码 | `server/` | 本地 MySQL 测试通过，未部署到微信云托管 |
| 实际运营后台 | 暂无 | 尚未接入真实后端，不能作为正式后台交付 |
| 微信云托管环境 | 暂无配置 | `cloudEnvId` 为空 |
| 真实微信支付 | 暂无 | 仍为模拟支付 |

不要把上述两个 Render Demo 地址当作正式生产环境。

---

## 4. 已确定的核心业务规则

### 4.1 场馆与场地

- 单场馆：边线·足球公园。
- 共 11 块七人制场地，全部为 `50m × 30m`，14 人/队。
- A1–A4、B1–B3、C1–C4。
- A 区横放、B 区横放、C 区竖放。

### 4.2 固定场次与价格

工作日：

| 时段 | 全场 | 半场 |
| --- | ---: | ---: |
| 17:00–19:00 | ¥600 | ¥300 |
| 19:00–21:00 | ¥700 | ¥350 |
| 21:00–23:00 | ¥600 | ¥300 |

周末：

| 时段 | 全场 | 半场 |
| --- | ---: | ---: |
| 16:00–18:00 | ¥600 | ¥300 |
| 18:00–20:00 | ¥700 | ¥350 |
| 20:00–22:00 | ¥700 | ¥350 |

### 4.3 预订方式

- 半场：1 支球队，占 1 个半场单位。
- 全场：2 支球队，占满整个时段。
- 空场：可选择半场或全场。
- 已有 1 支球队预订半场：可加入约球，只能按半场下单，确认页不再显示半场/全场切换。
- 已满 2 个单位：不可预订。
- 后台关闭：不可预订。

### 4.4 球队资料

- 主队名称、水平、球衣颜色、人数。
- 客队名称、水平、球衣颜色、人数。
- 客队联系人、客队手机号选填。
- 球队水平：娱乐、中等、强队。
- 球衣颜色：白色、黑色、绿色、红色、蓝色、黄色。

### 4.5 饮品

- 前台只展示后台“上架 + 置顶”的饮品。
- 当前默认饮品：矿泉水。
- 前台只支持整箱购买。
- 默认价格 ¥20/箱，24 瓶/箱。
- 订单会扣减库存，取消或退款通过后会恢复库存。
- 置顶数量由后台配置，默认 1，可在后台调整。

### 4.6 订单状态

```text
pending 待支付
paid 待使用
refunding 退款中
refunded 已退款
completed 已完成
cancelled 已取消
```

---

## 5. 项目结构

```text
.
├── index.html                  # Web Demo 总入口
├── user/                       # Web 用户端 Demo HTML
├── admin/                      # 早期合并版 Web 后台 Demo
├── admin-web/                  # 独立后台静态站点（单独部署 Render）
│   ├── index.html
│   └── assets/
├── assets/                     # Web Demo 共享脚本、样式、图片
├── miniprogram/                # 原生微信小程序
│   ├── app.js / app.json / app.wxss
│   ├── config/index.js         # cloudEnvId、服务名、本地 API 地址
│   ├── custom-tab-bar/         # 底部导航
│   ├── utils/
│   │   ├── api.js              # callContainer / wx.request
│   │   └── util.js             # 日期、金额、订单视图等
│   ├── pages/                  # 仅用户端页面
│   └── assets/                 # 小程序图片、Tab 图标
├── server/                     # 微信云托管独立容器后端
│   ├── Dockerfile
│   ├── .env.example
│   ├── package.json
│   ├── scripts/integration.js  # 真实 MySQL 集成测试
│   ├── test/lib.test.js        # 单元测试
│   └── src/
│       ├── index.js            # Express 入口
│       ├── db.js               # 建表、种子、自动迁移
│       ├── booking.js          # 场次规则和球队校验
│       ├── auth.js             # 微信身份 / 管理员 JWT
│       ├── lib.js
│       └── routes/
│           ├── public.js
│           ├── user.js
│           └── admin.js
├── docker-compose.yml          # 本地 MySQL + API
├── tests/
│   ├── smoke.cjs               # Web Demo 冒烟测试
│   └── miniprogram-pages.cjs   # 小程序页面编译测试
├── docs/
│   ├── WECHAT_CLOUD_DEPLOYMENT.md
│   └── HANDOFF.md              # 本文档
├── PRODUCT_REQUIREMENTS.md     # 早期 PRD，部分内容已落后于当前代码
└── README.md
```

---

## 6. 本地开发与测试

### 6.1 启动本地后端和 MySQL

需要 Docker Desktop：

```bash
docker compose up -d --build
```

本地 API：

```text
http://127.0.0.1:3100
```

健康检查：

```bash
curl http://127.0.0.1:3100/api/public/health
```

本地演示管理员账号：

```text
admin / 123456
```

### 6.2 后端检查

```bash
cd server
npm run check
npm test
npm run test:integration
```

### 6.3 打开小程序

用微信开发者工具打开 `miniprogram/`。

本地开发时：

- `apiMode` 保持 `cloud`
- `cloudEnvId` 为空会自动请求 `http://127.0.0.1:3100`
- 本地请求通过 `X-Debug-Openid` 模拟微信用户

正式上线时：

- 必须设置真实 `cloudEnvId`
- 必须设置 `serviceName: "sideline-booking-api"` 或云托管实际服务名
- 不允许继续请求 `127.0.0.1`

### 6.4 本地打开独立后台

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

浏览器访问：

```text
http://127.0.0.1:4173/admin-web/
```

---

## 7. 后端 API 与接口约定

### 7.1 公共接口

```text
GET /api/public/health
GET /api/public/venue
GET /api/public/dates?days=7
GET /api/public/booking-board?date=YYYY-MM-DD
GET /api/public/pitches?date=YYYY-MM-DD
GET /api/public/slots?date=YYYY-MM-DD&pitchId=A1
GET /api/public/settings
GET /api/public/beverages
```

小程序订场主要使用：

```text
GET /api/public/booking-board?date=2026-12-20
```

返回当天 3 个固定场次，每个场次包含 11 块场地的占用状态和球队信息。

### 7.2 用户接口

需要通过微信云托管访问，服务端从 `x-wx-openid` 获取身份：

```text
GET   /api/me
PATCH /api/me
POST  /api/orders
GET   /api/orders
GET   /api/orders/:id
POST  /api/orders/:id/pay-mock
POST  /api/orders/:id/cancel
POST  /api/orders/:id/refund
```

创建订单关键字段：

```json
{
  "date": "2026-12-20",
  "pitchId": "A1",
  "time": "17:00",
  "mode": "half",
  "customerName": "方洲",
  "customerPhone": "13800138000",
  "team": "白鹭 FC",
  "teamLevel": "强队",
  "jerseyColor": "白色",
  "playerCount": 14,
  "note": "",
  "beverages": [
    {
      "beverageId": "BEV-WATER",
      "unit": "box",
      "quantity": 1
    }
  ]
}
```

全场订单还需要：

```json
{
  "mode": "full",
  "team2": "海之星",
  "team2Level": "中等",
  "team2JerseyColor": "蓝色",
  "team2PlayerCount": 14,
  "team2ContactName": "",
  "team2ContactPhone": ""
}
```

### 7.3 管理员接口

```text
POST  /api/admin/login
GET   /api/admin/me
GET   /api/admin/dashboard
GET   /api/admin/orders
GET   /api/admin/orders/:id
POST  /api/admin/orders/:id/confirm-payment
POST  /api/admin/orders/:id/complete
POST  /api/admin/orders/:id/cancel
POST  /api/admin/refunds/:orderId/approve
POST  /api/admin/refunds/:orderId/reject
GET   /api/admin/schedule
POST  /api/admin/slots/toggle
GET   /api/admin/pitches
PATCH /api/admin/pitches/:id
GET   /api/admin/beverages
POST  /api/admin/beverages
PATCH /api/admin/beverages/:id
POST  /api/admin/beverages/:id/toggle-active
POST  /api/admin/beverages/:id/toggle-pin
GET   /api/admin/venue
PATCH /api/admin/venue
GET   /api/admin/users
GET   /api/admin/settings
PATCH /api/admin/settings
```

管理员登录后使用 JWT：

```http
Authorization: Bearer <token>
```

---

## 8. 伙伴需要完成的工作

### P0：正式上线前必须完成

#### 任务 1：部署真实后端与数据库

参考 `docs/WECHAT_CLOUD_DEPLOYMENT.md`。

需要做：

1. 准备正式小程序 AppID。
2. 创建微信云托管环境。
3. 创建云托管 MySQL。
4. 部署 `server/` 容器到服务 `sideline-booking-api`。
5. 配置环境变量：
   - `NODE_ENV=production`
   - `WX_CLOUD_ENV_ID`
   - `WX_CLOUD_SERVICE_NAME=sideline-booking-api`
   - `MYSQL_ADDRESS`
   - `MYSQL_USERNAME`
   - `MYSQL_PASSWORD`
   - `MYSQL_DATABASE`
   - `JWT_SECRET`
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `ALLOW_DEBUG_AUTH=false`
   - `ENABLE_MOCK_PAYMENT=false`
6. 确认 `/api/public/health` 可访问。
7. 在 `miniprogram/config/index.js` 填写真实 `cloudEnvId`。
8. 在 `miniprogram/project.config.json` 替换真实 `appid`。
9. 用微信开发者工具连接真实云托管环境验证。

#### 任务 2：把独立后台接入真实后端

当前缺口最大的是这里。`admin-web` 目前仍是静态演示版。

需要做：

1. 用真实 API 客户端替换 `admin-web/assets/admin.js` / `data.js` 里的 `PitchStore` 本地存储。
2. 登录页调用 `POST /api/admin/login`，保存 JWT。
3. 登录后调用 `GET /api/admin/me` 校验会话。
4. 将订单、排期、场地、饮品、场馆、用户、预约设置页面全部改为真实 API。
5. 所有修改需要真实写入云数据库，并在小程序刷新后可见。
6. 配置真实 CORS 允许后台域名。
7. 重新部署一个真正连接后端的独立 Render 地址。
8. 当前 `https://sideline-admin-demo.onrender.com` 只能作为界面 Demo，不可作为正式后台交付。

#### 任务 3：接入真实微信支付与退款

当前支付接口仅为：

```text
POST /api/orders/:id/pay-mock
```

生产环境 `ENABLE_MOCK_PAYMENT=false` 时该接口不可用。

需要做：

1. 配置微信支付商户号、API v3 密钥、商户证书和私钥。
2. 后端创建预支付订单。
3. 小程序调用 `wx.requestPayment`。
4. 配置支付结果回调接口。
5. 回调验证签名并做幂等处理。
6. 只有支付回调确认后才把订单从 `pending` 改为 `paid`。
7. 实现原路退款接口。
8. 后台退款审核通过后调用微信退款并写退款结果。
9. 处理支付超时、重复支付、退款失败、对账等异常。

如果甲方决定不走线上支付，则必须重新明确业务方案，例如：

- 改为到店付款；
- 后台人工确认收款；
- 调整订单状态和用户端文案。

不能直接带模拟支付上线。

#### 任务 4：生产数据初始化与清理

需要做：

- 确认正式云数据库中没有测试订单、测试用户和遗留演示数据。
- 校准场馆名称、地址、电话、营业时间。
- 确认 11 块场地编号、方向和尺寸。
- 确认固定场次和半场/全场价格。
- 确认矿泉水初始价格、库存和置顶状态。
- 设置强管理员密码。
- 设置长期随机 `JWT_SECRET`。
- 根据业务确认 `autoCancelMinutes`、`refundHours` 和预约须知。

#### 任务 5：真实设备全流程验收

至少两台手机，分别使用不同微信账号：

1. 用户 A 登录并进入首页。
2. 选择日期、时段、场地。
3. 分别验证半场、全场、约球加入。
4. 填写主客队信息和球衣颜色。
5. 加购矿泉水并确认金额。
6. 完成真实支付。
7. 用户 B 同时抢同一场次，验证不会超卖。
8. 两支球队分别加入同一时段，验证满场。
9. 后台查看订单和球队资料。
10. 申请退款，后台审核，验证订单状态和时段释放。
11. 验证饮品库存扣减及退款恢复。
12. 验证地图导航、拨打电话、返回、下拉刷新、弱网、重复点击。
13. iOS 和 Android 各至少测试一台。

#### 任务 6：小程序合规、审核和发布

需要做：

1. 注册并认证正式小程序。
2. 选择适合的体育/场馆服务类目。
3. 完成小程序备案。
4. 配置隐私保护指引和用户隐私协议。
5. 声明手机号等用户信息用途。
6. 清理开发文案、模拟支付文案和测试入口。
7. 上传体验版，让甲方验收。
8. 提交微信审核。
9. 审核通过后正式发布。

### P1：正式交付前建议完成

- 替换演示用二维码为真实可扫描核销凭证。
- 后台增加扫码核销能力。
- 接入微信订阅消息：支付成功、开场提醒、退款结果。
- 饮品图片改为对象存储 URL，不建议长期生产使用 Base64 存数据库。
- 增加管理员操作日志。
- 增加接口限流、参数校验和异常监控。
- 配置云数据库备份和恢复演练。
- 配置服务日志、告警和错误追踪。
- 准备用户协议、退款规则、隐私政策和场馆客服入口。
- 确认是否需要发票、会员、优惠券等后续能力。

### P2：可后续迭代

- 常用球队保存。
- 用户收藏场地。
- 多管理员和角色权限。
- 财务对账和报表导出。
- 消息中心。
- 优惠券、会员积分、储值余额。
- 真实评价发布与审核。

---

## 9. 上线前检查清单

### 基础设施

- [ ] 微信云托管环境已创建
- [ ] 云托管 MySQL 已创建并备份策略已确认
- [ ] 后端容器 `sideline-booking-api` 已部署
- [ ] 云数据库自动建表和迁移成功
- [ ] `/api/public/health` 返回 healthy
- [ ] `cloudEnvId` 和正式 `appid` 已配置

### 支付

- [ ] 微信支付商户号已配置
- [ ] 支付证书和私钥已配置
- [ ] 预支付、回调和 `wx.requestPayment` 已联调
- [ ] 支付回调幂等已实现
- [ ] 原路退款已实现
- [ ] 模拟支付已在生产禁用
- [ ] 用户端“模拟支付”文案已移除

### 管理后台

- [ ] 独立后台已完成真实登录
- [ ] 独立后台所有页面已接入真实 API
- [ ] 管理员密码已修改
- [ ] 订单、排期、场地、饮品、场馆、用户和设置均能真实修改
- [ ] 后台修改后小程序能实时或刷新后看到
- [ ] 新后台已部署到独立地址

### 业务与数据

- [ ] 11 块场地正确
- [ ] 场地方向和尺寸正确
- [ ] 工作日/周末场次价格正确
- [ ] 半场/全场/约球规则正确
- [ ] 饮品默认数据正确
- [ ] 测试订单和测试用户已清理
- [ ] 正式管理员账号已初始化

### 测试

- [ ] 后端语法检查通过
- [ ] 单元测试通过
- [ ] 真实 MySQL 集成测试通过
- [ ] iOS 真机主流程通过
- [ ] Android 真机主流程通过
- [ ] 双用户并发抢场通过
- [ ] 支付/退款/库存联动通过
- [ ] 后台与小程序数据同步通过

### 发布

- [ ] 隐私政策与用户隐私保护指引完成
- [ ] 小程序备案完成
- [ ] 体验版提交甲方验收
- [ ] 微信审核通过
- [ ] 正式版本发布

---

## 10. 已知限制与注意事项

1. `admin-web` 当前仍是本地演示数据，不是真实后台。
2. Render 上两个地址都是 Demo，不是生产环境。
3. 小程序目前使用模拟支付。
4. 当前订单二维码仅用于 UI 展示，不能作为真实核销码。
5. 饮品图片上传在独立后台 Demo 中是本地图片预览；真实后台对接后建议改用对象存储。
6. `PRODUCT_REQUIREMENTS.md` 是早期 P0 PRD，包含按小时预约、按瓶购买等旧规则；以当前代码和本文档的业务规则为准。
7. 旧数据库可能存在演示订单或旧按小时库存记录；正式环境建议使用干净数据库并执行新初始化。
8. 仓库不保存任何生产密钥。GitHub Token、Render API Key、数据库密码、JWT、支付证书都应由平台环境变量或密钥管理配置。
9. 之前沟通过程中使用过的 Token 建议全部轮换，不要交给第三方或提交到仓库。
10. 小程序正式发布前必须替换 `touristappid`，否则无法作为正式小程序上传发布。

---

## 11. 交接验收标准

接手伙伴完成工作后，至少应满足：

1. 真实云托管后端可用，数据持久化到云 MySQL。
2. 真实独立后台可登录并操作真实数据。
3. 小程序不再依赖本机 `127.0.0.1`。
4. 真实微信支付和退款可完成。
5. 两台真机可以同时下单并正确控制半场/全场占用。
6. 管理后台操作能同步到小程序。
7. 没有测试数据、模拟支付文案和明文密钥。
8. 体验版通过甲方验收并完成微信审核发布。

