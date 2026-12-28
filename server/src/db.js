const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const { sessionsForDate } = require("./booking");

const HOURS = [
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
    navigation_address VARCHAR(255) NULL,
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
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
    zone CHAR(1) NULL,
    source_label VARCHAR(20) NULL,
    orientation ENUM('vertical','horizontal') NULL,
    sort_order INT NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS beverages (
    id VARCHAR(40) PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    category VARCHAR(40) NOT NULL,
    mark VARCHAR(4) NOT NULL,
    bottle_price DECIMAL(10,2) NOT NULL,
    box_price DECIMAL(10,2) NOT NULL,
    units_per_box INT NOT NULL DEFAULT 24,
    stock INT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    pinned TINYINT(1) NOT NULL DEFAULT 0,
    image MEDIUMTEXT NULL,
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
    mode ENUM('half','full') NOT NULL DEFAULT 'half',
    teams_json JSON NULL,
    court_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    beverage_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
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
  `CREATE TABLE IF NOT EXISTS order_beverages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id CHAR(36) NOT NULL,
    beverage_id VARCHAR(40) NOT NULL,
    beverage_name VARCHAR(60) NOT NULL,
    unit ENUM('bottle','box') NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    bottle_count INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    INDEX idx_order_beverages_order (order_id),
    CONSTRAINT fk_order_beverages_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_beverages_beverage FOREIGN KEY (beverage_id) REFERENCES beverages(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS slot_inventory (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_date DATE NOT NULL,
    pitch_id VARCHAR(20) NOT NULL,
    start_time CHAR(5) NOT NULL,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    half_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    full_price DECIMAL(10,2) NOT NULL DEFAULT 0,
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
    INDEX idx_order_slots_slot (slot_id),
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
      (id, name, slogan, address, phone, navigation_address, latitude, longitude,
       open_time, close_time, rating, review_count, description, tags_json)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, '08:00', '23:00', 4.9, 326, ?, ?)`,
    [
      "边线·足球公园",
      "灯光亮起，马上开球",
      "海口市琼山区滨江足球场",
      "0898-6680 1888",
      "海南省海口市琼山区滨江路滨江足球馆",
      19.9805601,
      110.395066,
      "海口琼山滨江灯光球场，11 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
      JSON.stringify(["FIFA认证草", "夜间灯光", "免费停车", "更衣淋浴"]),
    ]
  );

  const pitchDefinitions = [
    ["A1", "A", "1-1", "horizontal"],
    ["A2", "A", "1-2", "horizontal"],
    ["A3", "A", "1-3", "horizontal"],
    ["A4", "A", "1-4", "horizontal"],
    ["B1", "B", "2号场", "horizontal"],
    ["B2", "B", "3号场", "horizontal"],
    ["B3", "B", "4号场", "horizontal"],
    ["C1", "C", "5-1", "vertical"],
    ["C2", "C", "5-2", "vertical"],
    ["C3", "C", "5-3", "vertical"],
    ["C4", "C", "5-4", "vertical"],
  ];
  const pitches = pitchDefinitions.map(([id, zone, sourceLabel, orientation], index) => [
    id,
    `${id} · 七人制`,
    id,
    "7人制",
    "FIFA认证人造草",
    420,
    14,
    "50m × 30m",
    `${sourceLabel}${orientation === "vertical" ? "竖放" : "横放"}`,
    "active",
    zone,
    sourceLabel,
    orientation,
    index + 1,
  ]);
  for (const pitch of pitches) {
    await connection.query(
      `INSERT IGNORE INTO pitches
        (id, name, short_name, type, surface, base_price, capacity, area, feature, status,
         zone, source_label, orientation, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      pitch
    );
  }

  const beverages = [
    ["BEV-WATER", "矿泉水", "饮用水", "水", 0, 20, 24, 480, 1, 1, 1],
  ];
  for (const beverage of beverages) {
    await connection.query(
      `INSERT IGNORE INTO beverages
        (id, name, category, mark, bottle_price, box_price, units_per_box, stock,
         active, pinned, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      beverage
    );
  }

  // ADMIN_PASSWORD 只用于首次初始化管理员记录；已存在时不覆盖，后续改密由后台接口维护。
  const adminPassword = process.env.ADMIN_PASSWORD || "change-me";
  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await connection.query(
    `INSERT IGNORE INTO admin_users (id, username, password_hash, display_name, role, enabled)
     VALUES (?, ?, ?, '周教练', 'owner', 1)`,
    ["admin-owner", process.env.ADMIN_USERNAME || "admin", passwordHash]
  );

  const settings = {
    minDuration: 1,
    maxDuration: 1,
    refundHours: 12,
    autoCancelMinutes: 15,
    allowMultipleHours: false,
    maxPinnedBeverages: 1,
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
      for (const session of sessionsForDate(date)) {
        rows.push([
          date,
          pitch.id,
          session.start,
          session.fullPrice,
          session.halfPrice,
          session.fullPrice,
          "available",
        ]);
      }
    }
  }
  const chunkSize = 500;
  for (let index = 0; index < rows.length; index += chunkSize) {
    const chunk = rows.slice(index, index + chunkSize);
    await connection.query(
      `INSERT INTO slot_inventory
        (booking_date, pitch_id, start_time, price, half_price, full_price, status)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         price = VALUES(price),
         half_price = VALUES(half_price),
         full_price = VALUES(full_price)`,
      [chunk]
    );
  }
}

async function ensureColumn(connection, table, column, definition) {
  const [rows] = await connection.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
  if (!rows.length) {
    await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function ensureIndex(connection, table, indexName, definition) {
  const [rows] = await connection.query(
    `SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`,
    [indexName]
  );
  if (!rows.length) {
    await connection.query(`ALTER TABLE \`${table}\` ADD ${definition}`);
  }
}

async function dropIndexIfExists(connection, table, indexName) {
  const [rows] = await connection.query(
    `SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`,
    [indexName]
  );
  if (rows.length) {
    await connection.query(`ALTER TABLE \`${table}\` DROP INDEX \`${indexName}\``);
  }
}

async function migrateSchema(connection) {
  await ensureColumn(connection, "pitches", "zone", "CHAR(1) NULL");
  await ensureColumn(connection, "pitches", "source_label", "VARCHAR(20) NULL");
  await ensureColumn(
    connection,
    "pitches",
    "orientation",
    "ENUM('vertical','horizontal') NULL"
  );
  await ensureColumn(
    connection,
    "orders",
    "court_amount",
    "DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER duration_hours"
  );
  await ensureColumn(
    connection,
    "orders",
    "beverage_amount",
    "DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER court_amount"
  );
  await ensureColumn(connection, "venues", "navigation_address", "VARCHAR(255) NULL");
  await ensureColumn(connection, "venues", "latitude", "DECIMAL(10,7) NULL");
  await ensureColumn(connection, "venues", "longitude", "DECIMAL(10,7) NULL");
  await ensureColumn(connection, "beverages", "image", "MEDIUMTEXT NULL");
  await ensureColumn(
    connection,
    "orders",
    "mode",
    "ENUM('half','full') NOT NULL DEFAULT 'half' AFTER duration_hours"
  );
  await ensureColumn(connection, "orders", "teams_json", "JSON NULL AFTER mode");
  await ensureColumn(
    connection,
    "slot_inventory",
    "half_price",
    "DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER price"
  );
  await ensureColumn(
    connection,
    "slot_inventory",
    "full_price",
    "DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER half_price"
  );
  await ensureIndex(
    connection,
    "order_slots",
    "idx_order_slots_slot",
    "INDEX idx_order_slots_slot (slot_id)"
  );
  await dropIndexIfExists(connection, "order_slots", "uk_order_slot");
}

async function migrateBusinessDefaults(connection) {
  const [markerRows] = await connection.query(
    "SELECT setting_key FROM settings WHERE setting_key = 'migration_11_pitches_v1'"
  );
  if (!markerRows.length) {
    const pitchDefinitions = [
      ["A1", "A", "1-1", "horizontal"],
      ["A2", "A", "1-2", "horizontal"],
      ["A3", "A", "1-3", "horizontal"],
      ["A4", "A", "1-4", "horizontal"],
      ["B1", "B", "2号场", "horizontal"],
      ["B2", "B", "3号场", "horizontal"],
      ["B3", "B", "4号场", "horizontal"],
      ["C1", "C", "5-1", "vertical"],
      ["C2", "C", "5-2", "vertical"],
      ["C3", "C", "5-3", "vertical"],
      ["C4", "C", "5-4", "vertical"],
    ];
    for (const [index, [id, zone, sourceLabel, orientation]] of pitchDefinitions.entries()) {
      const feature = `${sourceLabel}${orientation === "vertical" ? "竖放" : "横放"}`;
      await connection.query(
        `INSERT INTO pitches
          (id, name, short_name, type, surface, base_price, capacity, area, feature,
           status, zone, source_label, orientation, sort_order)
         VALUES (?, ?, ?, '7人制', 'FIFA认证人造草', 420, 14, '50m × 30m', ?,
           'active', ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name), type = VALUES(type), surface = VALUES(surface),
           base_price = VALUES(base_price), capacity = VALUES(capacity), area = VALUES(area),
           feature = VALUES(feature), status = VALUES(status), zone = VALUES(zone),
           source_label = VALUES(source_label), orientation = VALUES(orientation),
           sort_order = VALUES(sort_order)`,
        [id, `${id} · 七人制`, id, feature, zone, sourceLabel, orientation, index + 1]
      );
    }
    await connection.query(
      "INSERT INTO settings (setting_key, value_json) VALUES ('migration_11_pitches_v1', JSON_OBJECT('applied', true))"
    );
  }

  await connection.query(
    `UPDATE settings
     SET value_json = JSON_SET(value_json, '$.maxPinnedBeverages', 3)
     WHERE setting_key = 'booking_rules'
       AND JSON_EXTRACT(value_json, '$.maxPinnedBeverages') IS NULL`
  );
  await connection.query(
    `UPDATE venues SET description = ?
     WHERE id = 1 AND description LIKE '%6 片场地%'`,
    ["海口琼山滨江灯光球场，11 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。"]
  );

  const [alignmentRows] = await connection.query(
    "SELECT setting_key FROM settings WHERE setting_key = 'migration_demo_alignment_v1'"
  );
  if (!alignmentRows.length) {
    const pitchDefinitions = [
      ["A1", "A", "1-1", "horizontal"],
      ["A2", "A", "1-2", "horizontal"],
      ["A3", "A", "1-3", "horizontal"],
      ["A4", "A", "1-4", "horizontal"],
      ["B1", "B", "2号场", "horizontal"],
      ["B2", "B", "3号场", "horizontal"],
      ["B3", "B", "4号场", "horizontal"],
      ["C1", "C", "5-1", "vertical"],
      ["C2", "C", "5-2", "vertical"],
      ["C3", "C", "5-3", "vertical"],
      ["C4", "C", "5-4", "vertical"],
    ];
    for (const [index, [id, zone, sourceLabel, orientation]] of pitchDefinitions.entries()) {
      const feature = `${sourceLabel}${orientation === "vertical" ? "竖放" : "横放"}`;
      await connection.query(
        `UPDATE pitches
         SET name = ?, short_name = ?, type = '7人制', surface = 'FIFA认证人造草',
             base_price = 300, capacity = 14, area = '50m × 30m', feature = ?,
             status = 'active', zone = ?, source_label = ?, orientation = ?, sort_order = ?
         WHERE id = ?`,
        [`${id} · 七人制`, id, feature, zone, sourceLabel, orientation, index + 1, id]
      );
    }
    await connection.query(
      `UPDATE venues
       SET navigation_address = COALESCE(navigation_address, ?),
           latitude = COALESCE(latitude, ?),
           longitude = COALESCE(longitude, ?)
       WHERE id = 1`,
      ["海南省海口市琼山区滨江路滨江足球馆", 19.9805601, 110.395066]
    );
    await connection.query(
      `UPDATE beverages
       SET name = '矿泉水', category = '饮用水', mark = '水',
           bottle_price = 0, box_price = 20, units_per_box = 24, stock = 480,
           active = 1, pinned = 1, sort_order = 1
       WHERE id = 'BEV-WATER'`
    );
    await connection.query(
      "UPDATE beverages SET active = 0, pinned = 0 WHERE id <> 'BEV-WATER'"
    );
    await connection.query(
      `UPDATE settings
       SET value_json = JSON_SET(
         value_json,
         '$.minDuration', 1,
         '$.maxDuration', 1,
         '$.allowMultipleHours', false,
         '$.maxPinnedBeverages', 1,
         '$.servicePhone', '0898-6680 1888'
       )
       WHERE setting_key = 'booking_rules'`
    );
    await connection.query(
      "UPDATE slot_inventory SET status = 'available', order_id = NULL WHERE status IN ('held','booked')"
    );
    await connection.query(
      "INSERT INTO settings (setting_key, value_json) VALUES ('migration_demo_alignment_v1', JSON_OBJECT('applied', true))"
    );
  }
}

async function initDatabase() {
  await withColdStartRetry(ensureDatabase);
  pool = mysql.createPool(dbConfig(true));
  for (const statement of schemaStatements) {
    await withColdStartRetry(() => pool.query(statement));
  }
  await migrateSchema(pool);
  await pool.query("ALTER TABLE pitches MODIFY COLUMN type VARCHAR(20) NULL");
  await pool.query(
    `UPDATE venues
     SET address = ?, description = ?, phone = ?
     WHERE id = 1 AND address = '杭州市滨江区江虹路 188 号'`,
    [
      "海口市琼山区滨江足球场",
      "海口琼山滨江灯光球场，11 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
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
    await migrateBusinessDefaults(connection);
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
