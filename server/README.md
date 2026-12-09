# sideline-booking-api

微信云托管独立容器后端。

## 本地启动

推荐从仓库根目录使用：

```bash
docker compose up -d --build
```

API 地址：`http://127.0.0.1:3100`

## 检查与测试

```bash
npm run check
npm run test:integration
```

集成测试要求本地 API 与 MySQL 已启动。

## 主要接口

- `GET /api/public/venue`
- `GET /api/public/dates`
- `GET /api/public/pitches`
- `GET /api/public/slots`
- `GET /api/me`
- `POST /api/orders`
- `POST /api/orders/:id/pay-mock`
- `POST /api/orders/:id/refund`
- `GET /api/public/beverages`
- `POST /api/admin/login`
- `GET /api/admin/dashboard`
- `GET /api/admin/orders`
- `GET /api/admin/schedule`
- `GET /api/admin/beverages`
- `POST /api/admin/beverages`
- `POST /api/admin/beverages/:id/toggle-pin`
- `PATCH /api/admin/pitches/:id`
- `PATCH /api/admin/venue`
- `PATCH /api/admin/settings`
