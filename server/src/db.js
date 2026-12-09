const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");

const HOURS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
];

let pool;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseAddress(value) {
  if (!value) return null;
  const [host, port] = value.split(":");
  return { host, port: Number(port || 3306) };
}

function dbConfig(includeDatabase = true) {
  const cloudAddress = parseAddress(process.env.MYSQL_ADDRESS);
  const database = process.env.MYSQL_DATABASE || process.env.DB_NAME || "sideline_booking";
  return {
    host: cloudAddress?.host || process.env.DB_HOST || "127.0.0.1",
    port: cloudAddress?.port || Number(process.env.DB_PORT || 3306),
    user: process.env.MYSQL_USERNAME || process.env.DB_USER || "root",
    password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || "",
    database: includeDatabase ? database : undefined,
    waitForConnections: true,
    connectionLimit: 8,
    queueLimit: 0,
    decimalNumbers: true,
    dateStrings: true,
    timezone: "+08:00",
    charset: "utf8mb4",
  };
}

function databaseName() {
  const name = process.env.MYSQL_DATABASE || process.env.DB_NAME || "sideline_booking";
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error("数据库名称只能包含字母、数字和下划线");
  }
  return name;
}

async function withColdStartRetry(operation, attempts = 8) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const retryable =
        /resuming|ECONNRESET|ETIMEDOUT|PROTOCOL_CONNECTION_LOST|ER_CON_COUNT_ERROR/i.test(
          `${error.code || ""} ${error.message || ""}`
        );
      if (!retryable || attempt === attempts) throw error;
      await sleep(Math.min(1000 * attempt, 5000));
    }
  }
  throw lastError;
}

async function ensureDatabase() {
  const rootPool = mysql.createPool(dbConfig(false));
  try {
    await withColdStartRetry(() =>
      rootPool.query(
        `CREATE DATABASE IF NOT EXISTS \`${databaseName()}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      )
    );
  } finally {
    await rootPool.end();
  }
}

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS venues (
    id TINYINT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slogan VARCHAR(160) NOT NULL,
    address VARCHAR(255) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    open_time CHAR(5) NOT NULL DEFAULT '08:00',
    close_time CHAR(5) NOT NULL DEFAULT '23:00',
    rating DECIMAL(2,1) NOT NULL DEFAULT 4.9,
    review_count INT NOT NULL DEFAULT 0,
    description TEXT NOT NULL,
    tags_json JSON NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS pitches (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    short_name VARCHAR(20) NOT NULL,
    type VARCHAR(20) NULL,
    surface VARCHAR(80) NOT NULL,
    base_price DECIMAL(10,2) NOT NULL,
    capacity INT NOT NULL,
    area VARCHAR(40) NOT NULL,
    feature VARCHAR(80) NOT NULL,
    status ENUM('active','maintenance') NOT NULL DEFAULT 'active',
    sort_order INT NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    openid VARCHAR(96) NOT NULL UNIQUE,
    unionid VARCHAR(96) NULL,
    nickname VARCHAR(60) NOT NULL DEFAULT '球友',
    avatar_url VARCHAR(500) NULL,
    phone VARCHAR(20) NULL,
    role ENUM('user','admin') NOT NULL DEFAULT 'user',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS admin_users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    display_name VARCHAR(60) NOT NULL,
    role ENUM('operator','owner') NOT NULL DEFAULT 'operator',
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    last_login_at DATETIME NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id CHAR(36) PRIMARY KEY,
    order_no VARCHAR(40) NOT NULL UNIQUE,
    user_id VARCHAR(36) NOT NULL,
    venue_name VARCHAR(100) NOT NULL,
    pitch_id VARCHAR(20) NOT NULL,
    pitch_name VARCHAR(80) NOT NULL,
    booking_date DATE NOT NULL,
    start_time CHAR(5) NOT NULL,
    end_time CHAR(5) NOT NULL,
    duration_hours TINYINT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status ENUM('pending','paid','refunding','refunded','completed','cancelled') NOT NULL,
    customer_name VARCHAR(60) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    team_name VARCHAR(80) NULL,
    note VARCHAR(500) NULL,
    source VARCHAR(30) NOT NULL DEFAULT 'miniprogram',
    payment_method VARCHAR(40) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_orders_user (user_id, created_at),
    INDEX idx_orders_status (status, created_at),
    INDEX idx_orders_date (booking_date, start_time),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_orders_pitch FOREIGN KEY (pitch_id) REFERENCES pitches(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS slot_inventory (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_date DATE NOT NULL,
    pitch_id VARCHAR(20) NOT NULL,
    start_time CHAR(5) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    status ENUM('available','held','booked','closed') NOT NULL DEFAULT 'available',
    order_id CHAR(36) NULL,
    note VARCHAR(120) NULL,
    version INT NOT NULL DEFAULT 0,
    UNIQUE KEY uk_slot (booking_date, pitch_id, start_time),
    INDEX idx_slots_date_status (booking_date, status),
    CONSTRAINT fk_slots_pitch FOREIGN KEY (pitch_id) REFERENCES pitches(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS order_slots (
    order_id CHAR(36) NOT NULL,
    slot_id BIGINT UNSIGNED NOT NULL,
    start_time CHAR(5) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (order_id, slot_id),
    UNIQUE KEY uk_order_slot (slot_id),
    CONSTRAINT fk_order_slots_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_slots_slot FOREIGN KEY (slot_id) REFERENCES slot_inventory(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS refunds (
    id CHAR(36) PRIMARY KEY,
    order_id CHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    reason VARCHAR(500) NULL,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    reviewed_by VARCHAR(36) NULL,
    reviewed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_refunds_status (status, created_at),
    CONSTRAINT fk_refunds_order FOREIGN KEY (order_id) REFERENCES orders(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    value_json JSON NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function slotPrice(pitch, date, time) {
  const hour = Number(time.slice(0, 2));
  const weekday = parseDateKey(date).getDay();
  return Number(pitch.base_price) + (hour >= 18 ? 100 : 0) + ([0, 6].includes(weekday) ? 40 : 0);
}

async function seedData(connection = pool) {
  await connection.query(
    `INSERT IGNORE INTO venues
      (id, name, slogan, address, phone, open_time, close_time, rating, review_count, description, tags_json)
      VALUES (1, ?, ?, ?, ?, '08:00', '23:00', 4.9, 326, ?, ?)`,
    [
      "边线·足球公园",
      "灯光亮起，马上开球",
      "海口市琼山区滨江足球场",
      "0898-6680 1888",
      "海口琼山滨江灯光球场，6 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
      JSON.stringify(["FIFA认证草", "夜间灯光", "免费停车", "更衣淋浴"]),
    ]
  );

  const pitches = [
    ["A1", "A1 · 七人制", "A1", "7人制", "FIFA认证人造草", 420, 14, "60 × 40m", "边线灯光场", "active", 1],
    ["A2", "A2 · 七人制", "A2", "7人制", "FIFA认证人造草", 420, 14, "60 × 40m", "近更衣区", "active", 2],
    ["B1", "B1 · 五人制", "B1", "5人制", "高弹人造草", 280, 10, "40 × 20m", "围网场地", "active", 3],
    ["B2", "B2 · 五人制", "B2", "5人制", "高弹人造草", 280, 10, "40 × 20m", "适合夜场", "active", 4],
    ["C1", "C1 · 十一人制", "C1", "11人制", "双色人造草", 780, 22, "100 × 64m", "标准比赛场", "active", 5],
    ["C2", "C2 · 十一人制", "C2", "11人制", "双色人造草", 780, 22, "100 × 64m", "本周维护", "maintenance", 6],
  ];
  for (const pitch of pitches) {
    await connection.query(
      `INSERT IGNORE INTO pitches
        (id, name, short_name, type, surface, base_price, capacity, area, feature, status, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      pitch
    );
  }

  const adminPassword = process.env.ADMIN_PASSWORD || "change-me";
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await connection.query(
    `INSERT IGNORE INTO admin_users (id, username, password_hash, display_name, role, enabled)
     VALUES (?, ?, ?, '周教练', 'owner', 1)`,
    ["admin-owner", process.env.ADMIN_USERNAME || "admin", passwordHash]
  );

  const settings = {
    minDuration: 1,
    maxDuration: 3,
    refundHours: 12,
    autoCancelMinutes: 15,
    allowMultipleHours: true,
    announcement: "雨天取消可全额退款，开赛前 12 小时可申请退款。",
    servicePhone: "0898-6680 1888",
  };
  await connection.query(
    `INSERT IGNORE INTO settings (setting_key, value_json) VALUES ('booking_rules', ?)`,
    [JSON.stringify(settings)]
  );
}

async function ensureInventory(days = 16, connection = pool) {
  const [pitches] = await connection.query("SELECT * FROM pitches");
  const rows = [];
  const start = addDays(new Date(), -1);
  for (let dayIndex = 0; dayIndex < days; dayIndex += 1) {
    const date = dateKey(addDays(start, dayIndex));
    for (const pitch of pitches) {
      for (const time of HOURS) {
        rows.push([date, pitch.id, time, slotPrice(pitch, date, time), "available"]);
      }
    }
  }
  const chunkSize = 500;
  for (let index = 0; index < rows.length; index += chunkSize) {
    const chunk = rows.slice(index, index + chunkSize);
    await connection.query(
      `INSERT IGNORE INTO slot_inventory (booking_date, pitch_id, start_time, price, status) VALUES ?`,
      [chunk]
    );
  }
}

async function initDatabase() {
  await withColdStartRetry(ensureDatabase);
  pool = mysql.createPool(dbConfig(true));
  for (const statement of schemaStatements) {
    await withColdStartRetry(() => pool.query(statement));
  }
  await pool.query("ALTER TABLE pitches MODIFY COLUMN type VARCHAR(20) NULL");
  await pool.query(
    `UPDATE venues
     SET address = ?, description = ?, phone = ?
     WHERE id = 1 AND address = '杭州市滨江区江虹路 188 号'`,
    [
      "海口市琼山区滨江足球场",
      "海口琼山滨江灯光球场，6 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
      "0898-6680 1888",
    ]
  );
  await pool.query(
    `UPDATE settings
     SET value_json = JSON_SET(value_json, '$.servicePhone', '0898-6680 1888')
     WHERE setting_key = 'booking_rules'
       AND JSON_UNQUOTE(JSON_EXTRACT(value_json, '$.servicePhone')) = '0571-8800 1888'`
  );
  await pool.query(
    `DELETE FROM order_slots
     WHERE order_id IN (SELECT id FROM orders WHERE status IN ('cancelled','refunded'))`
  );
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await seedData(connection);
    await ensureInventory(16, connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getPool() {
  if (!pool) throw new Error("数据库尚未初始化");
  return pool;
}

module.exports = {
  HOURS,
  dateKey,
  parseDateKey,
  addDays,
  slotPrice,
  initDatabase,
  getPool,
  ensureInventory,
  withColdStartRetry,
};
