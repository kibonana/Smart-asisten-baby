import crypto from 'crypto';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import {
  MAX_AD_BRANDS,
  type AdBannerRecord,
  type AdBrandCampaignSummary,
  type AdOwnerType,
  type AdVideoRecord,
  type BrandSalesRow,
  type BrandSalesSummary,
  type CategorySlug,
  type DiscountType,
  type HomeAdsPayload,
  type OrderHistoryPeriod,
  type OrderPaymentStatus,
  type OrderStatus,
  type PaymentMethodId,
  type PriceTier,
  type ProductRecord,
  type ReportDateFilter,
  type SalesOrderItemRecord,
  type SalesOrderRecord,
  type StoreAdminRecord,
  type StorePaymentSettings,
  type StorePublicInfo,
  type SubscriptionPlanId,
} from '../src/types.ts';
import { interleaveAdsFairlyByBrand, normalizeAdBrandKey } from '../src/utils/adBrandUtils.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const VIDEO_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'videos');
if (!fs.existsSync(VIDEO_UPLOAD_DIR)) {
  fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
}

export const BANNER_UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'banners');
if (!fs.existsSync(BANNER_UPLOAD_DIR)) {
  fs.mkdirSync(BANNER_UPLOAD_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'smart_baby.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
db.pragma('synchronous = FULL');
db.pragma('foreign_keys = ON');

// Precomputed salted scrypt hash for initial developer access (overridden if DEVELOPER_PASSWORD env is set)
const INITIAL_DEV_PASSWORD_HASH =
  'e94e0e9720679e375f0eec6a7c79115d:2e818542d8d56da808c55bb78a1d97af5d9684392ed9567a94f2ed1c6e64fb8856cbf7c83c207841a0b5aec98f66fc5855dce78dc63060c5b1e4d40ac8abe117';

export const PLAN_CATALOG: Record<SubscriptionPlanId, { months: number; price: number }> = {
  '3_months': { months: 3, price: 450000 },
  '6_months': { months: 6, price: 800000 },
  '12_months': { months: 12, price: 1450000 },
};

export const AD_PLAN_CATALOG: Record<SubscriptionPlanId, { months: number; price: number }> = {
  '3_months': { months: 3, price: 2500000 },
  '6_months': { months: 6, price: 5000000 },
  '12_months': { months: 12, price: 7500000 },
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function addMonthsSqlDatetime(months: number): { start: string; end: string } {
  const now = new Date();
  const end = new Date(now.getTime());
  end.setMonth(end.getMonth() + months);
  return {
    start: now.toISOString(),
    end: end.toISOString(),
  };
}

function hasColumn(tableName: string, columnName: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === columnName);
}

function tableExists(tableName: string): boolean {
  const row = db
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`)
    .get(tableName);
  return Boolean(row);
}

/**
 * Initialize or safely migrate the multi-store SQLite database.
 */
export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_code TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      staff_password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      subscription_plan TEXT,
      subscription_price INTEGER NOT NULL DEFAULT 0,
      subscription_start_at TEXT,
      subscription_end_at TEXT,
      ad_mode TEXT NOT NULL DEFAULT 'none',
      ad_plan TEXT,
      ad_price INTEGER NOT NULL DEFAULT 0,
      ad_start_at TEXT,
      ad_end_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS developer_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS developer_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_tab TEXT NOT NULL DEFAULT 'pelanggan',
      last_activity_text TEXT NOT NULL DEFAULT '',
      last_updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL
    );
  `);

  // Safe incremental column upgrades on existing stores table
  if (!hasColumn('stores', 'ad_mode')) {
    db.exec(`ALTER TABLE stores ADD COLUMN ad_mode TEXT NOT NULL DEFAULT 'none';`);
  }
  if (!hasColumn('stores', 'ad_plan')) {
    db.exec(`ALTER TABLE stores ADD COLUMN ad_plan TEXT;`);
  }
  if (!hasColumn('stores', 'ad_price')) {
    db.exec(`ALTER TABLE stores ADD COLUMN ad_price INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!hasColumn('stores', 'ad_start_at')) {
    db.exec(`ALTER TABLE stores ADD COLUMN ad_start_at TEXT;`);
  }
  if (!hasColumn('stores', 'ad_end_at')) {
    db.exec(`ALTER TABLE stores ADD COLUMN ad_end_at TEXT;`);
  }
  if (!hasColumn('stores', 'is_registered')) {
    db.exec(`ALTER TABLE stores ADD COLUMN is_registered INTEGER NOT NULL DEFAULT 0;`);
    db.exec(`UPDATE stores SET is_registered = 1 WHERE LOWER(user_id) != 'toko01';`);
  }
  if (!hasColumn('stores', 'custom_background')) {
    db.exec(`ALTER TABLE stores ADD COLUMN custom_background TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('stores', 'owner_user_id')) {
    db.exec(`ALTER TABLE stores ADD COLUMN owner_user_id TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('stores', 'owner_password_hash')) {
    db.exec(`ALTER TABLE stores ADD COLUMN owner_password_hash TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('stores', 'is_trial')) {
    db.exec(`ALTER TABLE stores ADD COLUMN is_trial INTEGER NOT NULL DEFAULT 0;`);
  }
  db.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_stores_owner_user_id
     ON stores(LOWER(TRIM(owner_user_id)))
     WHERE TRIM(owner_user_id) != '';`
  );

  // Seed developer auth hash if absent
  const devRow = db.prepare(`SELECT id FROM developer_auth WHERE id = 1`).get();
  if (!devRow) {
    db.prepare(`INSERT INTO developer_auth (id, password_hash) VALUES (1, ?)`).run(
      INITIAL_DEV_PASSWORD_HASH
    );
  }

  // Seed developer last activity state row if absent
  const devStateRow = db.prepare(`SELECT id FROM developer_state WHERE id = 1`).get();
  if (!devStateRow) {
    db.prepare(
      `INSERT INTO developer_state (id, last_tab, last_activity_text, last_updated_at) VALUES (1, 'pelanggan', '', ?)`
    ).run(new Date().toISOString());
  }

  // Check if legacy single-store tables exist without store_id
  const productsTableExists = tableExists('products');
  const needsMigration = productsTableExists && !hasColumn('products', 'store_id');

  if (needsMigration) {
    migrateLegacySingleStoreData();
  } else {
    createMultiStoreTables();
  }

  // Safe incremental column upgrades on product_specs table
  if (!hasColumn('product_specs', 'ai_price_tier')) {
    db.exec(`ALTER TABLE product_specs ADD COLUMN ai_price_tier TEXT;`);
  }
  if (!hasColumn('product_specs', 'competitor_price_note')) {
    db.exec(`ALTER TABLE product_specs ADD COLUMN competitor_price_note TEXT NOT NULL DEFAULT '';`);
  }

  // Safe incremental column upgrades on ad_videos and ad_banners tables for brand ad duration & multi-brand
  if (!hasColumn('ad_videos', 'brand_key')) {
    db.exec(`ALTER TABLE ad_videos ADD COLUMN brand_key TEXT NOT NULL DEFAULT 'default';`);
  }
  if (!hasColumn('ad_videos', 'brand_name')) {
    db.exec(`ALTER TABLE ad_videos ADD COLUMN brand_name TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('ad_videos', 'package_months')) {
    db.exec(`ALTER TABLE ad_videos ADD COLUMN package_months INTEGER NOT NULL DEFAULT 3;`);
  }
  if (!hasColumn('ad_videos', 'expires_at')) {
    db.exec(`ALTER TABLE ad_videos ADD COLUMN expires_at TEXT;`);
  }
  db.exec(`DROP INDEX IF EXISTS idx_ad_videos_slot;`);
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_videos_brand_slot
      ON ad_videos(owner_type, COALESCE(store_id, 0), brand_key, slot_number);
  `);

  if (!hasColumn('ad_banners', 'brand_key')) {
    db.exec(`ALTER TABLE ad_banners ADD COLUMN brand_key TEXT NOT NULL DEFAULT 'default';`);
  }
  if (!hasColumn('ad_banners', 'brand_name')) {
    db.exec(`ALTER TABLE ad_banners ADD COLUMN brand_name TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('ad_banners', 'package_months')) {
    db.exec(`ALTER TABLE ad_banners ADD COLUMN package_months INTEGER NOT NULL DEFAULT 3;`);
  }
  if (!hasColumn('ad_banners', 'expires_at')) {
    db.exec(`ALTER TABLE ad_banners ADD COLUMN expires_at TEXT;`);
  }
  db.exec(`DROP INDEX IF EXISTS idx_ad_banners_slot;`);
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_banners_brand_slot
      ON ad_banners(owner_type, COALESCE(store_id, 0), brand_key, slot_number);
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS ad_brand_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('store', 'developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL,
      brand_name TEXT NOT NULL DEFAULT '',
      package_months INTEGER NOT NULL DEFAULT 3,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_brand_campaigns_key
      ON ad_brand_campaigns(owner_type, COALESCE(store_id, 0), brand_key);
  `);

  // Safe incremental column upgrades on store_inventory for product pricing & discounts
  if (!hasColumn('store_inventory', 'original_price')) {
    db.exec(`ALTER TABLE store_inventory ADD COLUMN original_price INTEGER NOT NULL DEFAULT 0;`);
    db.exec(`UPDATE store_inventory SET original_price = store_price WHERE original_price = 0 AND store_price > 0;`);
  }
  if (!hasColumn('store_inventory', 'discount_type')) {
    db.exec(`ALTER TABLE store_inventory ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'none';`);
  }
  if (!hasColumn('store_inventory', 'discount_value')) {
    db.exec(`ALTER TABLE store_inventory ADD COLUMN discount_value INTEGER NOT NULL DEFAULT 0;`);
  }

  // Safe incremental column upgrades on sales_orders & sales_order_items for Orderan Masuk / History Orderan & Pembayaran
  if (tableExists('sales_orders')) {
    if (!hasColumn('sales_orders', 'note')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN note TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'status')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN status TEXT NOT NULL DEFAULT 'incoming';`);
    }
    if (!hasColumn('sales_orders', 'printed_at')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN printed_at TEXT;`);
    }
    if (!hasColumn('sales_orders', 'printer_name')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN printer_name TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_method')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash';`);
    }
    if (!hasColumn('sales_orders', 'payment_status')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'waiting_cash';`);
    }
    if (!hasColumn('sales_orders', 'payment_channel')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_channel TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_reference')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_reference TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_target_summary')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_target_summary TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'qris_payload')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN qris_payload TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_verified_source')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_verified_source TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_commit_hash')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_commit_hash TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'payment_verification_proof')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_verification_proof TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_orders', 'paid_at')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN paid_at TEXT;`);
    }
    if (!hasColumn('sales_orders', 'payment_updated_at')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_updated_at TEXT;`);
    }
    if (!hasColumn('sales_orders', 'payment_expires_at')) {
      db.exec(`ALTER TABLE sales_orders ADD COLUMN payment_expires_at TEXT;`);
    }
    db.exec(
      `CREATE INDEX IF NOT EXISTS idx_sales_orders_store_status ON sales_orders(store_id, status, created_at);`
    );
    db.exec(
      `CREATE INDEX IF NOT EXISTS idx_sales_orders_payment_ref ON sales_orders(payment_reference);`
    );
  }
  if (tableExists('sales_order_items') && !hasColumn('sales_order_items', 'variant')) {
    db.exec(`ALTER TABLE sales_order_items ADD COLUMN variant TEXT NOT NULL DEFAULT '';`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS store_payment_settings (
      store_id INTEGER PRIMARY KEY,
      cash_enabled INTEGER NOT NULL DEFAULT 1,
      bank_transfer_enabled INTEGER NOT NULL DEFAULT 0,
      ewallet_qris_enabled INTEGER NOT NULL DEFAULT 0,
      bank_name TEXT NOT NULL DEFAULT '',
      bank_account_number TEXT NOT NULL DEFAULT '',
      bank_account_holder TEXT NOT NULL DEFAULT '',
      ewallet_provider TEXT NOT NULL DEFAULT '',
      ewallet_account_number TEXT NOT NULL DEFAULT '',
      ewallet_account_name TEXT NOT NULL DEFAULT '',
      qris_merchant_name TEXT NOT NULL DEFAULT '',
      qris_payload TEXT NOT NULL DEFAULT '',
      qris_image_url TEXT NOT NULL DEFAULT '',
      payment_instructions TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS payment_intents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      receipt_number TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending_online',
      payment_channel TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL,
      payment_target_summary TEXT NOT NULL DEFAULT '',
      qris_payload TEXT NOT NULL DEFAULT '',
      payment_commit_hash TEXT NOT NULL,
      payment_reveal_token TEXT NOT NULL,
      total_amount INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      verified_source TEXT NOT NULL DEFAULT '',
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(store_id, receipt_number)
    );
    CREATE INDEX IF NOT EXISTS idx_payment_intents_ref ON payment_intents(payment_reference);
  `);

  purgeExpiredAds();

  // Remove any legacy unregistered placeholder store so Developer Portal and login stay 100% consistent
  db.prepare(`DELETE FROM stores WHERE LOWER(TRIM(user_id)) = 'toko01' AND is_registered = 0`).run();
}

function createMultiStoreTables(): void {
  db.exec(`
    -- 1. Data utama produk (terpisah per store_id)
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      category_slug TEXT NOT NULL,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      size_volume TEXT NOT NULL DEFAULT '',
      barcode TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 2. Informasi dan spesifikasi produk
    CREATE TABLE IF NOT EXISTS product_specs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      composition TEXT NOT NULL DEFAULT '',
      specifications TEXT NOT NULL DEFAULT '',
      benefits TEXT NOT NULL DEFAULT '',
      usage_instructions TEXT NOT NULL DEFAULT '',
      age_recommendation TEXT NOT NULL DEFAULT '',
      verified_source TEXT NOT NULL DEFAULT '',
      ai_verified INTEGER NOT NULL DEFAULT 0,
      ai_price_tier TEXT,
      competitor_price_note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    -- 3. Foto produk
    CREATE TABLE IF NOT EXISTS product_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      primary_photo_url TEXT NOT NULL DEFAULT '',
      front_packaging_url TEXT NOT NULL DEFAULT '',
      back_packaging_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    -- 4. Harga dan stok toko
    CREATE TABLE IF NOT EXISTS store_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      original_price INTEGER NOT NULL DEFAULT 0,
      discount_type TEXT NOT NULL DEFAULT 'none',
      discount_value INTEGER NOT NULL DEFAULT 0,
      store_price INTEGER NOT NULL DEFAULT 0,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    -- 5. Riwayat pencarian dan perbandingan (terpisah per store_id)
    CREATE TABLE IF NOT EXISTS search_comparison_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      session_id TEXT NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('search', 'compare')),
      query_text TEXT NOT NULL DEFAULT '',
      category_slug TEXT NOT NULL DEFAULT '',
      result_count INTEGER NOT NULL DEFAULT 0,
      compared_product_ids TEXT NOT NULL DEFAULT '[]',
      user_needs_json TEXT NOT NULL DEFAULT '{}',
      ai_recommendation_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 6. Penilaian kepuasan konsumen (1 penilaian per sesi per toko)
    CREATE TABLE IF NOT EXISTS customer_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      session_id TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating IN (1, 2, 3)),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(store_id, session_id),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 7. Laporan aktivitas (terpisah per store_id)
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      session_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_id INTEGER,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 8. Video Iklan Berbayar (10 slot per brand, maks 10 brand per toko/pengembang)
    CREATE TABLE IF NOT EXISTS ad_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('store', 'developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL DEFAULT 'default',
      slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 10),
      title TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      duration_seconds REAL NOT NULL DEFAULT 0,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      brand_name TEXT NOT NULL DEFAULT '',
      package_months INTEGER NOT NULL DEFAULT 3,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 9. Gambar Banner Iklan Berbayar (10 slot per brand, maks 10 brand per toko/pengembang)
    CREATE TABLE IF NOT EXISTS ad_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('store', 'developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL DEFAULT 'default',
      slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 10),
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      brand_name TEXT NOT NULL DEFAULT '',
      package_months INTEGER NOT NULL DEFAULT 3,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    -- 9b. Daftar Campaign Brand Iklan Berbayar (maks 10 brand aktif bersamaan)
    CREATE TABLE IF NOT EXISTS ad_brand_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('store', 'developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL,
      brand_name TEXT NOT NULL DEFAULT '',
      package_months INTEGER NOT NULL DEFAULT 3,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_brand_campaigns_key
      ON ad_brand_campaigns(owner_type, COALESCE(store_id, 0), brand_key);
    CREATE INDEX IF NOT EXISTS idx_products_store_cat ON products(store_id, category_slug);
    CREATE INDEX IF NOT EXISTS idx_history_store_created ON search_comparison_history(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ratings_store_created ON customer_ratings(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_logs_store_created ON activity_logs(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_logs_action ON activity_logs(action_type);

    -- 10. Transaksi Penjualan / Sell-Out Konsumen (terpisah per store_id)
    CREATE TABLE IF NOT EXISTS sales_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      receipt_number TEXT NOT NULL,
      session_id TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      subtotal_amount INTEGER NOT NULL DEFAULT 0,
      priority_fee INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL DEFAULT 0,
      is_priority_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'incoming',
      printed_at TEXT,
      printer_name TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'cash',
      payment_status TEXT NOT NULL DEFAULT 'waiting_cash',
      payment_channel TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_target_summary TEXT NOT NULL DEFAULT '',
      qris_payload TEXT NOT NULL DEFAULT '',
      payment_verified_source TEXT NOT NULL DEFAULT '',
      payment_commit_hash TEXT NOT NULL DEFAULT '',
      payment_verification_proof TEXT NOT NULL DEFAULT '',
      paid_at TEXT,
      payment_updated_at TEXT,
      payment_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(store_id, receipt_number),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sales_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL DEFAULT 0,
      product_name TEXT NOT NULL DEFAULT '',
      brand TEXT NOT NULL DEFAULT '',
      variant TEXT NOT NULL DEFAULT '',
      category_slug TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price INTEGER NOT NULL DEFAULT 0,
      line_total INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (order_id) REFERENCES sales_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sales_orders_store_created ON sales_orders(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_sales_items_store_brand ON sales_order_items(store_id, brand, created_at);
  `);
}

function migrateLegacySingleStoreData(): void {
  db.pragma('foreign_keys = OFF');
  const runMigration = db.transaction(() => {
    // Carry over old staff password hash if present, else generate random placeholder
    let legacyStaffHash = hashPassword(crypto.randomBytes(12).toString('hex'));
    if (tableExists('staff_auth')) {
      const oldAuth = db.prepare(`SELECT password_hash FROM staff_auth WHERE id = 1`).get() as
        | { password_hash: string }
        | undefined;
      if (oldAuth?.password_hash) {
        legacyStaffHash = oldAuth.password_hash;
      }
    }

    const dates = addMonthsSqlDatetime(12);
    const storeInfo = db
      .prepare(
        `INSERT INTO stores (
          store_code, user_id, name, staff_password_hash, is_active,
          subscription_plan, subscription_price, subscription_start_at, subscription_end_at
        ) VALUES ('TOKO-01', 'toko01', 'Toko Bayi Bunda', ?, 1, '12_months', 1450000, ?, ?)`
      )
      .run(legacyStaffHash, dates.start, dates.end);
    const defaultStoreId = Number(storeInfo.lastInsertRowid);

    db.exec(`ALTER TABLE products RENAME TO products_legacy;`);
    db.exec(`ALTER TABLE search_comparison_history RENAME TO history_legacy;`);
    db.exec(`ALTER TABLE customer_ratings RENAME TO ratings_legacy;`);
    db.exec(`ALTER TABLE activity_logs RENAME TO logs_legacy;`);

    // Rename child tables so foreign keys point cleanly to the new products table
    db.exec(`ALTER TABLE product_specs RENAME TO product_specs_legacy;`);
    db.exec(`ALTER TABLE product_photos RENAME TO product_photos_legacy;`);
    db.exec(`ALTER TABLE store_inventory RENAME TO store_inventory_legacy;`);

    createMultiStoreTables();

    db.prepare(
      `INSERT INTO products (id, store_id, category_slug, name, brand, variant, size_volume, barcode, is_active, created_at, updated_at)
       SELECT id, ?, category_slug, name, brand, variant, size_volume, barcode, is_active, created_at, updated_at FROM products_legacy`
    ).run(defaultStoreId);

    db.exec(`
      INSERT INTO product_specs (id, product_id, description, composition, specifications, benefits, usage_instructions, age_recommendation, verified_source, ai_verified, updated_at)
      SELECT id, product_id, description, composition, specifications, benefits, usage_instructions, age_recommendation, verified_source, ai_verified, updated_at FROM product_specs_legacy;

      INSERT INTO product_photos (id, product_id, primary_photo_url, front_packaging_url, back_packaging_url, updated_at)
      SELECT id, product_id, primary_photo_url, front_packaging_url, back_packaging_url, updated_at FROM product_photos_legacy;

      INSERT INTO store_inventory (id, product_id, store_price, stock_qty, updated_at)
      SELECT id, product_id, store_price, stock_qty, updated_at FROM store_inventory_legacy;
    `);

    db.prepare(
      `INSERT INTO search_comparison_history (id, store_id, session_id, event_type, query_text, category_slug, result_count, compared_product_ids, user_needs_json, ai_recommendation_summary, created_at)
       SELECT id, ?, session_id, event_type, query_text, category_slug, result_count, compared_product_ids, user_needs_json, ai_recommendation_summary, created_at FROM history_legacy`
    ).run(defaultStoreId);

    db.prepare(
      `INSERT INTO customer_ratings (id, store_id, session_id, rating, created_at)
       SELECT id, ?, session_id, rating, created_at FROM ratings_legacy`
    ).run(defaultStoreId);

    db.prepare(
      `INSERT INTO activity_logs (id, store_id, session_id, action_type, target_id, metadata_json, created_at)
       SELECT id, ?, session_id, action_type, target_id, metadata_json, created_at FROM logs_legacy`
    ).run(defaultStoreId);

    db.exec(`
      DROP TABLE products_legacy;
      DROP TABLE product_specs_legacy;
      DROP TABLE product_photos_legacy;
      DROP TABLE store_inventory_legacy;
      DROP TABLE history_legacy;
      DROP TABLE ratings_legacy;
      DROP TABLE logs_legacy;
    `);
  });

  runMigration();
  db.pragma('foreign_keys = ON');
}

interface SeedProduct {
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  primaryPhotoUrl: string;
  storePrice: number;
  stockQty: number;
}

function seedInitialProductsForStore(storeId: number): void {
  const seeds: SeedProduct[] = [
    {
      categorySlug: 'susu-bayi',
      name: 'Lactogen 1 Happynutri',
      brand: 'Nestle',
      variant: 'Tahap 1 (Plain)',
      sizeVolume: '750 g',
      barcode: '8992696410121',
      description: 'Susu formula bayi bubuk untuk membantu memenuhi kebutuhan nutrisi awal si kecil apabila diperlukan pendampingan sesuai anjuran tenaga kesehatan.',
      composition: 'Laktosa, minyak nabati, susu bubuk skim, whey terdemineralisasi, prebiotik GOS/FOS, DHA, ARA, vitamin & mineral.',
      specifications: 'Kemasan dus karton berlapis aluminium foil, berat bersih 750 g, dilengkapi sendok takar higienis.',
      benefits: 'Mendukung asupan energi harian, zat besi, kalsium, dan probiotik L. reuteri untuk pencernaan nyaman.',
      usageInstructions: 'Cuci tangan dan sterilkan botol. Larutkan sesuai takaran pada kemasan dengan air matang hangat (~40°C).',
      ageRecommendation: '0–6 bulan (konsultasikan dengan tenaga kesehatan sebelum penggunaan)',
      verifiedSource: 'Label Kemasan Resmi Nestle Indonesia & BPOM RI',
      primaryPhotoUrl: '/src/assets/images/cat_susu_bayi_1795810588405.jpg',
      storePrice: 118000,
      stockQty: 14,
    },
    {
      categorySlug: 'susu-bayi',
      name: 'Bebelove 1 Formula Bayi',
      brand: 'Nutricia',
      variant: 'Tahap 1',
      sizeVolume: '800 g',
      barcode: '8993351112045',
      description: 'Formula bayi dalam kemasan kaleng higienis dengan kombinasi prebiotik FOS:GOS dan nutrisi esensial.',
      composition: 'Susu skim bubuk, laktosa, minyak nabati, galakto-oligosakarida (GOS), frukto-oligosakarida (FOS), DHA, AA, 14 vitamin & 9 mineral.',
      specifications: 'Kemasan kaleng 800 g dengan tutup rapat higienis, sendok takar di dalam kaleng.',
      benefits: 'Membantu memenuhi kebutuhan zat besi, kalsium, prebiotik untuk saluran cerna, dan asam lemak esensial.',
      usageInstructions: 'Gunakan air matang yang sudah didinginkan hingga hangat suam-suam kuku. Aduk hingga larut sempurna dan sajikan segera.',
      ageRecommendation: '0–6 bulan (sesuai petunjuk dokter/tenaga kesehatan)',
      verifiedSource: 'Situs Resmi Nutricia Indonesia & Informasi Kemasan Produk',
      primaryPhotoUrl: '/src/assets/images/cat_susu_bayi_1795810588405.jpg',
      storePrice: 159000,
      stockQty: 11,
    },
    {
      categorySlug: 'susu-bayi',
      name: 'S-26 Promil Gold Tahap 1',
      brand: 'Wyeth Nutrition',
      variant: 'Gold Tahap 1',
      sizeVolume: '900 g',
      barcode: '8992696523012',
      description: 'Formula bayi premium dengan protein alfa-laktalbumin, DHA, kolin, dan lutein untuk mendukung fase tumbuh kembang awal.',
      composition: 'Susu skim, laktosa, whey protein kaya alfa-laktalbumin, minyak nabati, oligofruktosa, DHA, AA, nukleotida, lutein, vitamin & mineral.',
      specifications: 'Kaleng logam 900 g dengan tutup pengunci mudah buka dan pengait sendok takar.',
      benefits: 'Mengandung nutrisi lengkap makro dan mikro termasuk kolin, zat besi, dan nukleotida.',
      usageInstructions: 'Ikuti tabel takaran usia pada kaleng. Jangan panaskan di microwave. Habiskan dalam 4 minggu setelah dibuka.',
      ageRecommendation: '0–6 bulan (konsultasikan kepada dokter anak untuk kebutuhan khusus)',
      verifiedSource: 'Kemasan Resmi Wyeth Nutrition S-26 Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_susu_bayi_1795810588405.jpg',
      storePrice: 335000,
      stockQty: 8,
    },
    {
      categorySlug: 'popok',
      name: 'Sweety Bronze Dry X-Pert',
      brand: 'Sweety',
      variant: 'Pants M',
      sizeVolume: 'M 32 pcs',
      barcode: '8993189270123',
      description: 'Popok celana harian dengan teknologi Smart Leak Lock yang menyerap cepat dan menjaga permukaan tetap kering.',
      composition: 'Non-woven lembut, pulp selulosa, polimer penyerap super (SAP), lapisan pelindung breathable, karet pinggang elastis.',
      specifications: 'Ukuran M (7–12 kg), isi 32 buah, tipe celana sekali pakai.',
      benefits: 'Daya serap hingga 12 jam untuk pemakaian siang dan malam dengan sirkulasi udara baik.',
      usageInstructions: 'Kenakan seperti celana, rapikan pelindung samping agar tidak terlipat. Ganti setiap 3–4 jam atau setelah BAB.',
      ageRecommendation: 'Berat badan bayi 7–12 kg',
      verifiedSource: 'Kemasan Resmi Sweety Care Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_popok_bayi_1795810588770.jpg',
      storePrice: 52000,
      stockQty: 26,
    },
    {
      categorySlug: 'popok',
      name: 'MamyPoko Pants X-tra Kering',
      brand: 'MamyPoko',
      variant: 'Pants M',
      sizeVolume: 'M 32 pcs',
      barcode: '8993189440210',
      description: 'Popok celana dengan bantalan X-tra Kering yang mampu menyerap berkali-kali tanpa mudah menggembung.',
      composition: 'Serat kapas sintetis lembut, gel penyerap tinggi, karet pinggang fleksibel, lapisan luar berpori.',
      specifications: 'Ukuran M (7–12 kg), isi 32 pcs, dilengkapi garis penanda bagian depan/belakang.',
      benefits: 'Menjaga kulit bayi tetap kering lebih lama dan mengurangi risiko lembap di area lipatan paha.',
      usageInstructions: 'Pastikan karet paha tidak menekuk ke dalam. Robek bagian samping saat melepas popok.',
      ageRecommendation: 'Berat badan bayi 7–12 kg',
      verifiedSource: 'Situs Resmi Unicharm MamyPoko Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_popok_bayi_1795810588770.jpg',
      storePrice: 64000,
      stockQty: 22,
    },
    {
      categorySlug: 'popok',
      name: 'Makuku Air Diapers Slim',
      brand: 'Makuku',
      variant: 'SAP Core Slim M',
      sizeVolume: 'M 32 pcs',
      barcode: '6973872190124',
      description: 'Popok super tipis 1,6 mm dengan inti struktur SAP murni tanpa pulp kayu sehingga anti gumpal dan tidak mudah bocor.',
      composition: '100% Super Absorbent Polymer (SAP) inti tipis, serat halus ramah kulit sensitif, indikator urin.',
      specifications: 'Ukuran M (6–11 kg), isi 32 pcs, ketebalan inti ±1,6 mm, fitur indikator kebasahan.',
      benefits: 'Tidak menggembung saat penuh, permukaan tetap rata, membantu mengurangi risiko ruam popok akibat gesekan.',
      usageInstructions: 'Periksa garis indikator kuning; bila berubah biru menandakan popok siap diganti.',
      ageRecommendation: 'Berat badan bayi 6–11 kg',
      verifiedSource: 'Spesifikasi Produk Resmi Makuku Family Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_popok_bayi_1795810588770.jpg',
      storePrice: 99000,
      stockQty: 15,
    },
    {
      categorySlug: 'skincare-bayi',
      name: "Johnson's Milk + Rice Baby Lotion",
      brand: "Johnson's Baby",
      variant: 'Milk + Rice',
      sizeVolume: '200 ml',
      barcode: '8991111105121',
      description: 'Losion pelembap harian untuk menjaga kelembutan kulit bayi dengan ekstrak protein susu dan beras.',
      composition: 'Aqua, Glycerin, Isopropyl Palmitate, Hydrolyzed Milk Protein, Oryza Sativa (Rice) Bran Extract, Vitamin E.',
      specifications: 'Botol pump 200 ml, pH seimbang, hypoallergenic, tanpa tambahan paraben dan pewarna.',
      benefits: 'Membantu melembapkan kulit kering bayi hingga 24 jam dengan tekstur ringan cepat meresap.',
      usageInstructions: 'Usapkan lembut ke seluruh tubuh bayi setelah mandi. Hanya untuk pemakaian luar.',
      ageRecommendation: 'Bayi baru lahir hingga balita',
      verifiedSource: "Kemasan Resmi Johnson's Baby Indonesia",
      primaryPhotoUrl: '/src/assets/images/cat_skincare_bayi_1795810589449.jpg',
      storePrice: 36000,
      stockQty: 24,
    },
    {
      categorySlug: 'skincare-bayi',
      name: 'Cetaphil Baby Daily Lotion',
      brand: 'Cetaphil',
      variant: 'With Organic Calendula',
      sizeVolume: '400 ml',
      barcode: '9318637043125',
      description: 'Losion wajah dan tubuh bayi dengan Calendula organik, minyak almond manis, dan minyak biji bunga matahari.',
      composition: 'Aqua, Helianthus Annuus Seed Oil, Sorbitol, Prunus Amygdalus Dulcis Oil, Calendula Officinalis Flower Extract, Panthenol.',
      specifications: 'Botol besar 400 ml, teruji dermatologis, bebas minyak mineral dan paraben.',
      benefits: 'Menenangkan kulit sensitif bayi sekaligus memperkuat lapisan pelindung kelembapan alami kulit.',
      usageInstructions: 'Oleskan secukupnya pada wajah dan tubuh bayi setelah mandi atau saat kulit terasa kering.',
      ageRecommendation: '0 bulan ke atas (kulit normal hingga sensitif)',
      verifiedSource: 'Situs Resmi Cetaphil Indonesia & BPOM',
      primaryPhotoUrl: '/src/assets/images/cat_skincare_bayi_1795810589449.jpg',
      storePrice: 138000,
      stockQty: 12,
    },
    {
      categorySlug: 'skincare-bayi',
      name: 'Mustela Hydra Bebe Body Lotion',
      brand: 'Mustela',
      variant: 'Avocado Perseose',
      sizeVolume: '300 ml',
      barcode: '3504105035822',
      description: 'Losion perawatan kulit bayi dengan 97% bahan alami termasuk paten Avocado Perseose untuk hidrasi intensif.',
      composition: 'Aqua, Helianthus Annuus Seed Oil, Glycerin, Persea Gratissima (Avocado) Fruit Extract, Jojoba Esters, Vitamin E.',
      specifications: 'Botol pump 300 ml buatan Prancis, teruji klinis aman sejak hari pertama kelahiran.',
      benefits: 'Memberikan kelembapan langsung dan jangka panjang serta menjaga kekayaan sel kulit bayi.',
      usageInstructions: 'Tekan pump secukupnya, aplikasikan pagi dan malam pada kulit tubuh yang bersih dan kering.',
      ageRecommendation: 'Sejak bayi baru lahir',
      verifiedSource: 'Data Produk Resmi Mustela Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_skincare_bayi_1795810589449.jpg',
      storePrice: 215000,
      stockQty: 9,
    },
    {
      categorySlug: 'botol-susu',
      name: 'Pigeon Nursing Bottle PP Standard',
      brand: 'Pigeon',
      variant: 'Peristaltic Plus 120ml',
      sizeVolume: '120 ml',
      barcode: '4902508003421',
      description: 'Botol susu berbahan Polypropylene (PP) bebas BPA yang ringan dengan dot silikon lembut untuk hisapan alami.',
      composition: 'Badan botol Polypropylene (BPA-free, tahan panas hingga 110°C), dot silikon food-grade.',
      specifications: 'Kapasitas 120 ml, leher standar, termasuk dot ukuran SS (newborn).',
      benefits: 'Ringan digenggam, ekonomis, dan sistem katup udara dasar membantu mengurangi tersedak.',
      usageInstructions: 'Cuci dengan sabun khusus botol dan sterilkan dengan air mendidih 3–5 menit atau alat steril uap.',
      ageRecommendation: '0–3 bulan (dot SS bawaan)',
      verifiedSource: 'Katalog Resmi Pigeon Baby Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_botol_susu_1795810589520.jpg',
      storePrice: 48000,
      stockQty: 30,
    },
    {
      categorySlug: 'botol-susu',
      name: "Dr. Brown's Options+ Anti-Colic",
      brand: "Dr. Brown's",
      variant: 'Wide-Neck 150ml',
      sizeVolume: '150 ml',
      barcode: '072239318522',
      description: 'Botol susu dengan sistem ventilasi internal paten untuk memisahkan udara dari susu sehingga mengurangi risiko kolik dan gas.',
      composition: 'Polypropylene bebas BPA, sistem ventilasi internal TPE & PP food-grade, dot silikon tingkat 1.',
      specifications: 'Kapasitas 150 ml, leher lebar, disertai sikat kecil pembersih pipa ventilasi.',
      benefits: 'Membantu mengurangi perut kembung, gumoh, dan menjaga kestabilan nutrisi susu dari oksidasi gelembung udara.',
      usageInstructions: 'Pasang pipa ventilasi internal hingga rapat sebelum menutup botol.',
      ageRecommendation: '0 bulan ke atas',
      verifiedSource: "Panduan Resmi Dr. Brown's Medical & Baby",
      primaryPhotoUrl: '/src/assets/images/cat_botol_susu_1795810589520.jpg',
      storePrice: 185000,
      stockQty: 10,
    },
    {
      categorySlug: 'botol-susu',
      name: 'Comotomo Silicone Baby Bottle',
      brand: 'Comotomo',
      variant: 'Soft Silicone 150ml',
      sizeVolume: '150 ml',
      barcode: '886074000017',
      description: 'Botol susu berbahan 100% silikon medis lembut menyerupai kulit dengan mulut ekstra lebar yang mudah dibersihkan tanpa sikat.',
      composition: 'Silikon medis higienis 100% bebas BPA, PVC, dan phthalate; ring pengunci PP tahan panas.',
      specifications: 'Kapasitas 150 ml, dual anti-colic vents pada dot, tahan suhu hingga 180°C.',
      benefits: 'Sangat lembut diremas bayi, meminimalkan bingung puting, serta paling mudah dicuci dengan tangan.',
      usageInstructions: 'Cuci bersih dengan air sabun hangat. Hindari benda tajam agar tidak menggores dinding silikon.',
      ageRecommendation: '0–3 bulan (dot slow flow 1 lubang)',
      verifiedSource: 'Spesifikasi Resmi Comotomo Baby',
      primaryPhotoUrl: '/src/assets/images/cat_botol_susu_1795810589520.jpg',
      storePrice: 265000,
      stockQty: 7,
    },
    {
      categorySlug: 'dot-bayi',
      name: 'Huki Orthodontic Silicone Nipple',
      brand: 'Baby Huki',
      variant: 'Orthodontic Size S (Isi 2)',
      sizeVolume: 'Isi 2 pcs (Size S)',
      barcode: '8992721004512',
      description: 'Dot berbentuk gepeng menyerupai puting ibu saat menyusui untuk membantu menjaga bentuk rahang dan gusi bayi.',
      composition: 'Silikon cair jernih food-grade, bebas BPA dan zat pewarna.',
      specifications: 'Ukuran S (lubang kecil), bentuk orthodontic, isi 2 pcs.',
      benefits: 'Membantu mencegah perubahan posisi gigi depan saat bayi mulai tumbuh gigi.',
      usageInstructions: 'Sterilkan 3 menit sebelum pemakaian pertama.',
      ageRecommendation: '0–3 bulan',
      verifiedSource: 'Data Produk Resmi Baby Huki Indonesia',
      primaryPhotoUrl: '',
      storePrice: 28000,
      stockQty: 40,
    },
    {
      categorySlug: 'dot-bayi',
      name: 'Pigeon Peristaltic Nipple Pack',
      brand: 'Pigeon',
      variant: 'Silikon Lembut Size M (Isi 2)',
      sizeVolume: 'Isi 2 pcs (Size M)',
      barcode: '4902508011228',
      description: 'Dot pengganti berbahan silikon elastis lembut dengan desain alur peristaltik untuk mendukung gerakan lidah alami.',
      composition: '100% silikon food-grade bebas BPA, tahan panas hingga 120°C.',
      specifications: 'Ukuran M (lubang Y-cut untuk usia 3–6 bulan), isi 2 buah per kemasan.',
      benefits: 'Katup udara anti-sedak menjaga aliran tetap stabil tanpa dot mengempis.',
      usageInstructions: 'Ganti dot setiap 1–2 bulan atau jika sudah terlihat buram/robek.',
      ageRecommendation: '3–6 bulan',
      verifiedSource: 'Kemasan Resmi Pigeon Indonesia',
      primaryPhotoUrl: '',
      storePrice: 38000,
      stockQty: 34,
    },
    {
      categorySlug: 'dot-bayi',
      name: 'Philips Avent Natural Response Teat',
      brand: 'Philips Avent',
      variant: 'Flow 3 (Isi 2)',
      sizeVolume: 'Isi 2 pcs (Flow 3)',
      barcode: '8710103989028',
      description: 'Dot pengganti untuk seri Natural Response dengan bukaan J-slit yang mencegah susu menetes saat botol dimiringkan.',
      composition: 'Silikon medis bebas BPA dengan tekstur permukaan lembut anti-selip.',
      specifications: 'Aliran Sedang (Flow 3), isi 2 pcs, kompatibel khusus dengan botol Philips Avent Natural.',
      benefits: 'Bayi dapat minum, menelan, dan bernapas sesuai ritme alami tanpa tersedak aliran berlebih.',
      usageInstructions: 'Periksa kondisi ujung dot sebelum sterilisasi.',
      ageRecommendation: '1 bulan ke atas',
      verifiedSource: 'Panduan Resmi Philips Avent',
      primaryPhotoUrl: '',
      storePrice: 95000,
      stockQty: 18,
    },
    {
      categorySlug: 'perlengkapan-makan',
      name: 'Baby Safe Spoon & Fork Set',
      brand: 'BabySafe',
      variant: 'Heat Indicator',
      sizeVolume: '1 Set (Sendok + Garpu)',
      barcode: '8994162003119',
      description: 'Set sendok dan garpu MPASI dengan ujung sensor suhu yang berubah warna jika makanan terlalu panas.',
      composition: 'Polypropylene & TPE food-grade, bebas BPA, PVC, dan ftalat.',
      specifications: 'Panjang 14 cm, ujung lunak aman untuk gusi sensitif, disertai kotak penyimpanan.',
      benefits: 'Membantu orang tua memastikan suhu MPASI aman (>40°C ujung sendok memudar menjadi putih).',
      usageInstructions: 'Cuci dengan sabun lembut dan air hangat. Jangan direbus.',
      ageRecommendation: '6 bulan ke atas (awal MPASI)',
      verifiedSource: 'Kemasan Resmi BabySafe Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_perlengkapan_makan_1795810590050.jpg',
      storePrice: 32000,
      stockQty: 25,
    },
    {
      categorySlug: 'perlengkapan-makan',
      name: 'Sugar Baby Silicone Suction Bowl Set',
      brand: 'Sugar Baby',
      variant: 'Suction Bowl + Spoon',
      sizeVolume: 'Mangkuk 350 ml + Sendok',
      barcode: '8997221640182',
      description: 'Mangkuk makan MPASI berbahan 100% food-grade silicone dengan alas hisap kuat agar tidak mudah tumpah.',
      composition: '100% FDA Food-Grade Silicone bebas BPA, tahan suhu -20°C hingga 220°C.',
      specifications: 'Kapasitas 350 ml, aman masuk microwave, freezer, dan sterilizer uap.',
      benefits: 'Menempel erat di meja kursi makan bayi sehingga mendukung latihan makan mandiri (BLW).',
      usageInstructions: 'Tekan dasar mangkuk di permukaan meja datar dan kering agar hisapan menempel maksimal.',
      ageRecommendation: '6 bulan ke atas',
      verifiedSource: 'Katalog Resmi Sugar Baby Indonesia',
      primaryPhotoUrl: '/src/assets/images/cat_perlengkapan_makan_1795810590050.jpg',
      storePrice: 89000,
      stockQty: 17,
    },
    {
      categorySlug: 'perlengkapan-makan',
      name: 'Mushie Silicone Feeding Set Complete',
      brand: 'Mushie',
      variant: 'Bib + Suction Plate + Spoon',
      sizeVolume: '3-Piece Set',
      barcode: '810052461023',
      description: 'Paket peralatan makan premium berbahan silikon lembut bebas bahan kimia berbahaya dengan desain ergonomis Skandinavia.',
      composition: '100% Platinum Food-Grade Silicone, bebas BPA, BPS, phthalate, dan PVC.',
      specifications: '1 piring sekat suction, 1 celemek kantong penadah, 1 sendok lembut.',
      benefits: 'Tahan noda, sangat awet, kantong celemek menadah makanan jatuh.',
      usageInstructions: 'Cuci dengan air hangat dan sabun lembut tanpa pewangi tajam setelah setiap pemakaian.',
      ageRecommendation: '6–36 bulan',
      verifiedSource: 'Spesifikasi Resmi Mushie Goods',
      primaryPhotoUrl: '/src/assets/images/cat_perlengkapan_makan_1795810590050.jpg',
      storePrice: 295000,
      stockQty: 6,
    },
    {
      categorySlug: 'perlengkapan-ibu-bayi',
      name: 'Gabag Kantong ASI Thermal 100ml',
      brand: 'Gabag',
      variant: 'Isi 30 Kantong',
      sizeVolume: '30 pcs @ 100 ml',
      barcode: '8997035611021',
      description: 'Kantong penyimpanan ASI perah pre-steril dengan double zipper anti bocor dan sensor indikator suhu.',
      composition: 'LDPE & PET food-grade pre-steril sinar gamma, bebas BPA.',
      specifications: 'Kapasitas 100 ml per kantong, isi 30 lembar, dapat berdiri tegak saat diisi.',
      benefits: 'Indikator suhu memudahkan ibu mengetahui kapan ASI hangat siap diminum.',
      usageInstructions: 'Tulis tanggal dan jam perah di label atas. Sisakan ruang udara ±2 cm sebelum dibekukan.',
      ageRecommendation: 'Untuk ibu menyusui',
      verifiedSource: 'Kemasan Resmi Gabag Indonesia',
      primaryPhotoUrl: '',
      storePrice: 39000,
      stockQty: 28,
    },
    {
      categorySlug: 'perlengkapan-ibu-bayi',
      name: 'Mooimom Silicone Breast Pump',
      brand: 'Mooimom',
      variant: 'Manual Hands-Free 100ml',
      sizeVolume: '100 ml + Tutup Penahan Debu',
      barcode: '8997210481024',
      description: 'Penampung ASI silikon lembut yang bekerja dengan hisapan alami untuk menampung ASI saat menyusui.',
      composition: '100% Food-Grade Liquid Silicone, bebas BPA, PVC, dan ftalat.',
      specifications: 'Kapasitas 100 ml, bagian alas dilengkapi suction cup agar tidak mudah terguling.',
      benefits: 'Praktis tanpa listrik dan tanpa suara bising; menghemat tetesan ASI.',
      usageInstructions: 'Remas bagian badan silikon, tempelkan corong ke payudara, lalu lepaskan remasan.',
      ageRecommendation: 'Untuk ibu menyusui',
      verifiedSource: 'Panduan Resmi Mooimom Indonesia',
      primaryPhotoUrl: '',
      storePrice: 129000,
      stockQty: 13,
    },
    {
      categorySlug: 'perlengkapan-ibu-bayi',
      name: 'Spectra Q+ Electric Breast Pump',
      brand: 'Spectra',
      variant: 'Single Electric Portable',
      sizeVolume: '1 Unit Mesin + Botol 160ml',
      barcode: '8809108013451',
      description: 'Pompa ASI elektrik berukuran ringkas dengan sistem tertutup (closed system) dan 5 tingkat pijatan.',
      composition: 'Unit motor ABS, corong dan botol PP bebas BPA, selang silikon food-grade, backflow protector.',
      specifications: 'Berat mesin 160 g, daya USB micro/adaptor, tingkat kebisingan rendah (<45 dB).',
      benefits: 'Sistem tertutup mencegah ASI masuk ke mesin sehingga higienis; nyaman dibawa bepergian.',
      usageInstructions: 'Mulai dengan mode pijat (massage) 2–3 menit sebelum beralih ke mode hisap.',
      ageRecommendation: 'Untuk ibu menyusui',
      verifiedSource: 'Buku Manual Resmi Spectra Baby Indonesia',
      primaryPhotoUrl: '',
      storePrice: 890000,
      stockQty: 4,
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (store_id, category_slug, name, brand, variant, size_volume, barcode, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertSpecs = db.prepare(`
    INSERT INTO product_specs (
      product_id, description, composition, specifications, benefits,
      usage_instructions, age_recommendation, verified_source, ai_verified
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertPhotos = db.prepare(`
    INSERT INTO product_photos (product_id, primary_photo_url, front_packaging_url, back_packaging_url)
    VALUES (?, ?, '', '')
  `);
  const insertInventory = db.prepare(`
    INSERT INTO store_inventory (product_id, original_price, discount_type, discount_value, store_price, stock_qty)
    VALUES (?, ?, 'none', 0, ?, ?)
  `);

  const runSeed = db.transaction(() => {
    for (const item of seeds) {
      const info = insertProduct.run(
        storeId,
        item.categorySlug,
        item.name,
        item.brand,
        item.variant,
        item.sizeVolume,
        item.barcode
      );
      const productId = Number(info.lastInsertRowid);
      insertSpecs.run(
        productId,
        item.description,
        item.composition,
        item.specifications,
        item.benefits,
        item.usageInstructions,
        item.ageRecommendation,
        item.verifiedSource
      );
      insertPhotos.run(productId, item.primaryPhotoUrl);
      insertInventory.run(productId, item.storePrice, item.storePrice, item.stockQty);
    }
  });

  runSeed();
}

// --- DEVELOPER AUTH & STORE MANAGEMENT ---

export function verifyDeveloperPassword(password: string): boolean {
  const row = db.prepare(`SELECT password_hash FROM developer_auth WHERE id = 1`).get() as
    | { password_hash: string }
    | undefined;
  if (!row) return false;
  return verifyPasswordHash(password, row.password_hash);
}

function isStoreSubscriptionValid(row: any): { valid: boolean; reason: string } {
  if (!row) {
    return { valid: false, reason: 'Toko tidak ditemukan.' };
  }
  if (!row.is_active) {
    return {
      valid: false,
      reason: 'Akun toko sedang dinonaktifkan oleh pengembang/pemilik aplikasi.',
    };
  }
  if (!row.subscription_end_at) {
    return {
      valid: false,
      reason: 'Toko belum memiliki paket berlangganan aktif.',
    };
  }
  const endTs = new Date(row.subscription_end_at).getTime();
  if (Number.isNaN(endTs) || endTs <= Date.now()) {
    return {
      valid: false,
      reason: 'Masa paket berlangganan toko telah habis. Silakan perpanjang melalui Pengembang.',
    };
  }
  return { valid: true, reason: '' };
}

function isAdPackageValid(row: any): boolean {
  if (!row || !row.is_active) return false;
  if (row.ad_mode !== 'store') return false;
  if (!row.ad_end_at) return false;
  const endTs = new Date(row.ad_end_at).getTime();
  return !Number.isNaN(endTs) && endTs > Date.now();
}

function mapStorePublic(row: any): StorePublicInfo {
  const check = isStoreSubscriptionValid(row);
  return {
    id: row.id,
    userId: row.user_id,
    ownerUserId: row.owner_user_id || '',
    name: row.name,
    isActive: Boolean(row.is_active),
    isRegistered: Boolean(row.is_registered),
    isSubscriptionValid: check.valid,
    subscriptionPlan: (row.subscription_plan as SubscriptionPlanId) || null,
    subscriptionEndAt: row.subscription_end_at || null,
    blockReason: check.reason,
    adMode: (row.ad_mode as AdOwnerType) || 'none',
    adPlan: (row.ad_plan as SubscriptionPlanId) || null,
    adEndAt: row.ad_end_at || null,
    isAdPackageValid: Boolean(row.is_trial) || isAdPackageValid(row),
    isTrial: Boolean(row.is_trial),
  };
}

function mapStoreAdmin(row: any): StoreAdminRecord {
  const base = mapStorePublic(row);
  return {
    ...base,
    subscriptionPrice: Number(row.subscription_price ?? 0),
    subscriptionStartAt: row.subscription_start_at || null,
    adPrice: Number(row.ad_price ?? 0),
    adStartAt: row.ad_start_at || null,
    productCount: Number(row.product_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPublicStores(): StorePublicInfo[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, owner_user_id, name, is_active, is_registered, is_trial, subscription_plan, subscription_end_at,
              ad_mode, ad_plan, ad_end_at
       FROM stores
       WHERE is_registered = 1 AND is_trial = 0
       ORDER BY id ASC`
    )
    .all();
  return rows.map(mapStorePublic);
}

export function listAllStoresForAdmin(): StoreAdminRecord[] {
  const rows = db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s
       WHERE s.is_registered = 1 AND s.is_trial = 0
       ORDER BY s.id DESC`
    )
    .all();
  return rows.map(mapStoreAdmin);
}

export function getStoreById(storeId: number): StorePublicInfo | null {
  const row = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId);
  return row ? mapStorePublic(row) : null;
}

export function getStoreCustomBackground(storeId: number): string {
  const row = db
    .prepare(`SELECT custom_background FROM stores WHERE id = ?`)
    .get(storeId) as { custom_background?: string } | undefined;
  return row?.custom_background || '';
}

export function setStoreCustomBackground(storeId: number, backgroundUrl: string): boolean {
  const info = db
    .prepare(
      `UPDATE stores SET custom_background = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
    )
    .run(backgroundUrl, storeId);
  return info.changes > 0;
}

export function verifyStoreStaffLogin(
  userId: string,
  password: string
): { ok: boolean; notFound?: boolean; store?: StorePublicInfo; error?: string } {
  const normalizedUser = userId.trim().toLowerCase();
  const row = db
    .prepare(`SELECT * FROM stores WHERE LOWER(TRIM(user_id)) = ?`)
    .get(normalizedUser) as any;

  if (!row) {
    return {
      ok: false,
      notFound: true,
      error: 'User ID toko tidak terdaftar. Pastikan User ID sesuai dengan yang didaftarkan di Pengembang.',
    };
  }

  const check = isStoreSubscriptionValid(row);
  if (!check.valid) {
    return { ok: false, error: check.reason };
  }

  if (
    typeof row.staff_password_hash !== 'string' ||
    !row.staff_password_hash.includes(':')
  ) {
    return { ok: false, notFound: true, error: 'Password toko belum diinisialisasi di server.' };
  }
  if (!verifyPasswordHash(password, row.staff_password_hash)) {
    return { ok: false, error: 'Password toko salah.' };
  }

  if (!row.is_registered) {
    db.prepare(`UPDATE stores SET is_registered = 1 WHERE id = ?`).run(row.id);
    row.is_registered = 1;
  }

  return { ok: true, store: mapStorePublic(row) };
}

export function verifyStoreOwnerLogin(
  userId: string,
  password: string,
  expectedStoreId?: number
): { ok: boolean; notFound?: boolean; store?: StorePublicInfo; error?: string } {
  const normalizedUser = userId.trim().toLowerCase();
  if (!normalizedUser) {
    return { ok: false, notFound: true, error: 'User ID Owner wajib diisi.' };
  }

  const row = db
    .prepare(
      `SELECT * FROM stores WHERE LOWER(TRIM(owner_user_id)) = ? AND TRIM(owner_user_id) != ''`
    )
    .get(normalizedUser) as any;

  if (!row) {
    return {
      ok: false,
      notFound: true,
      error: 'User ID Owner tidak terdaftar.',
    };
  }

  if (expectedStoreId && Number(row.id) !== Number(expectedStoreId)) {
    return {
      ok: false,
      error: 'User ID Owner tersebut bukan milik toko yang sedang dibuka.',
    };
  }

  const check = isStoreSubscriptionValid(row);
  if (!check.valid) {
    return { ok: false, error: check.reason };
  }

  if (
    typeof row.owner_password_hash !== 'string' ||
    !row.owner_password_hash.includes(':')
  ) {
    return { ok: false, notFound: true, error: 'Password Owner belum diinisialisasi di server.' };
  }
  if (!verifyPasswordHash(password, row.owner_password_hash)) {
    return { ok: false, error: 'Password Owner salah.' };
  }

  return { ok: true, store: mapStorePublic(row) };
}

function validateStoreUserIdsUnique(
  staffUserId: string,
  ownerUserId: string,
  excludeStoreId?: number
): void {
  const cleanStaff = staffUserId.trim().toLowerCase();
  const cleanOwner = ownerUserId.trim().toLowerCase();

  if (cleanStaff === '280308' || cleanOwner === '280308') {
    throw new Error('User ID 280308 khusus untuk Pengembang dan tidak dapat digunakan untuk toko.');
  }

  if (cleanStaff === 'trial account' || cleanOwner === 'trial account') {
    throw new Error('User ID "trial account" dicadangkan khusus untuk mode Trial Account.');
  }

  if (cleanOwner && cleanStaff === cleanOwner) {
    throw new Error('User ID Pegawai Toko dan User ID Menu Owner tidak boleh sama.');
  }

  const staffConflict = excludeStoreId
    ? db
        .prepare(
          `SELECT id FROM stores WHERE (LOWER(TRIM(user_id)) = ? OR (TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?)) AND id != ?`
        )
        .get(cleanStaff, cleanStaff, excludeStoreId)
    : db
        .prepare(
          `SELECT id FROM stores WHERE LOWER(TRIM(user_id)) = ? OR (TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?)`
        )
        .get(cleanStaff, cleanStaff);
  if (staffConflict) {
    throw new Error('User ID Pegawai Toko sudah digunakan oleh akun lain.');
  }

  if (cleanOwner) {
    const ownerConflict = excludeStoreId
      ? db
          .prepare(
            `SELECT id FROM stores WHERE (LOWER(TRIM(user_id)) = ? OR (TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?)) AND id != ?`
          )
          .get(cleanOwner, cleanOwner, excludeStoreId)
      : db
          .prepare(
            `SELECT id FROM stores WHERE LOWER(TRIM(user_id)) = ? OR (TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?)`
          )
          .get(cleanOwner, cleanOwner);
    if (ownerConflict) {
      throw new Error('User ID Menu Owner sudah digunakan oleh akun lain.');
    }
  }
}

export function verifyTrialAccountLogin(
  userId: string,
  password: string
): { ok: boolean; store?: StorePublicInfo; error?: string } {
  if (userId.trim().toLowerCase() !== 'trial account') {
    return { ok: false, error: 'Bukan kredensial Trial Account.' };
  }
  if (password !== '1111') {
    return { ok: false, error: 'Password Trial Account salah.' };
  }

  const dates = addMonthsSqlDatetime(12);
  let row = db
    .prepare(`SELECT * FROM stores WHERE LOWER(TRIM(user_id)) = 'trial account' AND is_trial = 1`)
    .get() as any;

  if (!row) {
    const info = db
      .prepare(
        `INSERT INTO stores (
          store_code, user_id, owner_user_id, name, staff_password_hash, owner_password_hash,
          is_active, is_registered, is_trial,
          subscription_plan, subscription_price, subscription_start_at, subscription_end_at,
          ad_mode, ad_plan, ad_price, ad_start_at, ad_end_at
        ) VALUES (?, 'trial account', '', 'Toko Trial Smart Baby', ?, '', 1, 0, 1, '12_months', 0, ?, ?, 'store', '12_months', 0, ?, ?)`
      )
      .run(
        `TRIAL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        hashPassword('1111'),
        dates.start,
        dates.end,
        dates.start,
        dates.end
      );
    const createdId = Number(info.lastInsertRowid);
    row = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(createdId);
  } else {
    db.prepare(
      `UPDATE stores
       SET is_active = 1,
           subscription_plan = '12_months',
           subscription_start_at = ?,
           subscription_end_at = ?,
           ad_mode = 'store',
           ad_plan = '12_months',
           ad_start_at = ?,
           ad_end_at = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(dates.start, dates.end, dates.start, dates.end, row.id);
    row = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(row.id);
  }

  const countRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM products WHERE store_id = ?`)
    .get(row.id) as { cnt: number };

  if ((countRow?.cnt || 0) === 0) {
    const trialSeeds: ProductUpsertInput[] = [
      {
        storeId: row.id,
        categorySlug: 'susu-bayi',
        name: 'Lactogrow 3 Madu',
        brand: 'Nestle',
        variant: 'Madu',
        sizeVolume: '750g',
        barcode: '8992696411234',
        description: 'Susu pertumbuhan bernutrisi dengan Lactobacillus reuteri, DHA, kalsium, dan vitamin untuk mendukung tumbuh kembang optimal.',
        composition: 'Padatan susu, minyak nabati, maltodekstrin, sukrosa, madu bubuk, minyak ikan (DHA), premiks vitamin & mineral, Lactobacillus reuteri.',
        specifications: 'Kemasan kotak 750 gram, rasa madu lembut tanpa pemanis buatan.',
        benefits: 'Membantu menjaga kesehatan saluran cerna dan mendukung kecerdasan serta kekuatan tulang anak.',
        usageInstructions: 'Larutkan 7 sendok takar ke dalam 180 ml air matang hangat. Sajikan segera setelah dilarutkan.',
        ageRecommendation: '1 – 3 Tahun',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'GOLD',
        competitorPriceNote: 'Pilihan ekonomis populer di toko bayi',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 118000,
        discountType: 'percent',
        discountValue: 10,
        storePrice: 106200,
        stockQty: 18,
      },
      {
        storeId: row.id,
        categorySlug: 'susu-bayi',
        name: 'S-26 Procal Gold Tahap 3',
        brand: 'Wyeth',
        variant: 'Vanila',
        sizeVolume: '900g',
        barcode: '8998888123456',
        description: 'Formula susu pertumbuhan premium dengan Multiexcel α-Lipids System, AA, DHA, dan protein berkualitas untuk daya pikir si kecil.',
        composition: 'Susu skim, laktosa, minyak nabati, oligofruktosa, konsentrat whey protein, DHA, AA, kolin, taurin, 12 vitamin & mineral.',
        specifications: 'Kaleng 900 gram dengan sendok takar higienis di tutup.',
        benefits: 'Mendukung perkembangan otak, penglihatan, serta daya tahan tubuh anak aktif.',
        usageInstructions: 'Campurkan 5 sendok takar rata ke dalam 180 ml air hangat (±45°C).',
        ageRecommendation: '1 – 3 Tahun',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'PREMIUM',
        competitorPriceNote: 'Kelas premium dengan nutrisi lengkap',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 315000,
        discountType: 'none',
        discountValue: 0,
        storePrice: 315000,
        stockQty: 10,
      },
      {
        storeId: row.id,
        categorySlug: 'popok',
        name: 'Pampers Baby Dry Pants L',
        brand: 'Pampers',
        variant: 'Celana Size L',
        sizeVolume: 'Isi 30 pcs',
        barcode: '4902430771122',
        description: 'Popok celana ekstra kering hingga 12 jam dengan saluran udara breathable agar kulit bayi tetap nyaman sepanjang malam.',
        composition: 'Non-woven lembut, pulp selulosa, gel penyerap super (SAP), film PE breathable, karet pinggang elastis.',
        specifications: 'Ukuran L (9–14 kg), isi 30 popok celana dengan indikator pipis.',
        benefits: 'Menjaga kulit bayi tetap kering, bebas ruam popok, dan bebas gerak.',
        usageInstructions: 'Pakaikan seperti celana biasa dan ganti setiap 4–6 jam atau saat indikator warna berubah.',
        ageRecommendation: '9 – 14 kg (Bayi 8–24 Bulan)',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'PLATINUM',
        competitorPriceNote: 'Daya serap tinggi kelas menengah-atas',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 95000,
        discountType: 'nominal',
        discountValue: 10000,
        storePrice: 85000,
        stockQty: 24,
      },
      {
        storeId: row.id,
        categorySlug: 'skincare-bayi',
        name: 'Cetaphil Baby Gentle Wash & Shampoo',
        brand: 'Cetaphil',
        variant: 'Calendula Organik',
        sizeVolume: '230ml',
        barcode: '3499320011223',
        description: 'Sabun mandi sekaligus sampo lembut bebas sabun dan paraben dengan ekstrak calendula organik untuk kulit sensitif bayi.',
        composition: 'Aqua, Cocamidopropyl Betaine, Glycerin, Panthenol, Calendula Officinalis Flower Extract, Tocopherol.',
        specifications: 'Botol pump 230 ml, pH seimbang, hypoallergenic, tidak perih di mata.',
        benefits: 'Membersihkan tanpa mengeringkan serta menenangkan kulit bayi yang sensitif.',
        usageInstructions: 'Tuangkan ke telapak tangan atau waslap basah, usapkan lembut ke rambut & tubuh lalu bilas bersih.',
        ageRecommendation: '0+ Bulan (Newborn)',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'PLATINUM',
        competitorPriceNote: 'Teruji dermatologis untuk kulit sensitif',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 129000,
        discountType: 'none',
        discountValue: 0,
        storePrice: 129000,
        stockQty: 14,
      },
      {
        storeId: row.id,
        categorySlug: 'botol-susu',
        name: 'Pigeon Wide Neck SofTouch PPSU',
        brand: 'Pigeon',
        variant: 'Wide Neck',
        sizeVolume: '240ml',
        barcode: '4902508003456',
        description: 'Botol susu PPSU bebas BPA tahan panas hingga 180°C dengan dot peristaltic plus yang meniru hisapan alami bayi.',
        composition: 'Botol Polyphenylsulfone (PPSU) food-grade bebas BPA, dot silikon lembut medis.',
        specifications: 'Kapasitas 240 ml, dilengkapi katup anti-kolik (AVS) dan dot ukuran M.',
        benefits: 'Mengurangi risiko kembung/kolik dan membantu bayi tidak bingung puting.',
        usageInstructions: 'Sterilkan botol dan dot sebelum pemakaian pertama serta cuci bersih dengan sabun khusus botol setelah dipakai.',
        ageRecommendation: '3+ Bulan',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'PREMIUM',
        competitorPriceNote: 'Material PPSU awet tahan sterilisasi uap',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 155000,
        discountType: 'none',
        discountValue: 0,
        storePrice: 155000,
        stockQty: 12,
      },
      {
        storeId: row.id,
        categorySlug: 'perlengkapan-jalan-bayi',
        name: 'Cocolatte Pockit Compact Stroller',
        brand: 'Cocolatte',
        variant: 'Cabin Size Abu-Abu',
        sizeVolume: '1 Unit (4.8 kg)',
        barcode: '8994455667788',
        description: 'Kereta dorong bayi lipat super ringkas berukuran kabin pesawat dengan kanopi pelindung matahari dan sabuk pengaman 5 titik.',
        composition: 'Rangka aluminium ringan, kain kanvas breathable, roda PU anti-selip.',
        specifications: 'Berat 4.8 kg, beban maksimal 20 kg, lipat dua langkah ukuran cabin-friendly.',
        benefits: 'Praktis dibawa bepergian atau naik pesawat dengan posisi duduk nyaman dan aman.',
        usageInstructions: 'Buka kunci rangka hingga berbunyi klik sebelum mendudukkan bayi dan selalu pasang sabuk pengaman 5 titik.',
        ageRecommendation: '6 Bulan – 3 Tahun (Maks 20 kg)',
        verifiedSource: 'Data Demo Trial Smart Baby',
        aiVerified: true,
        aiPriceTier: 'PREMIUM',
        competitorPriceNote: 'Ringan dan muat di bagasi kabin',
        primaryPhotoUrl: '',
        frontPackagingUrl: '',
        backPackagingUrl: '',
        originalPrice: 1650000,
        discountType: 'percent',
        discountValue: 10,
        storePrice: 1485000,
        stockQty: 5,
      },
    ];
    for (const seed of trialSeeds) {
      createProduct(seed);
    }
  }

  return { ok: true, store: mapStorePublic(row) };
}

export function registerStoreWithPlan(input: {
  name: string;
  userId: string;
  staffPassword: string;
  ownerUserId?: string;
  ownerPassword?: string;
  planId: SubscriptionPlanId;
  subscriptionPriceOverride?: number;
  adMode?: 'none' | 'store' | 'developer';
  adPlan?: SubscriptionPlanId | null;
  adPriceOverride?: number;
}): StoreAdminRecord {
  const cleanName = input.name.trim();
  const cleanUserId = input.userId.trim();
  const cleanOwnerUserId = (input.ownerUserId || '').trim();
  const plan = PLAN_CATALOG[input.planId];
  if (!plan) {
    throw new Error('Pilihan paket berlangganan tidak valid.');
  }

  validateStoreUserIdsUnique(cleanUserId, cleanOwnerUserId);

  const storeCode = `S-${crypto.randomUUID().slice(0, 8)}`;
  const dates = addMonthsSqlDatetime(plan.months);
  const passwordHash = hashPassword(input.staffPassword);
  const ownerPasswordHash =
    cleanOwnerUserId && input.ownerPassword?.trim()
      ? hashPassword(input.ownerPassword.trim())
      : '';
  const finalSubPrice =
    typeof input.subscriptionPriceOverride === 'number' &&
    Number.isFinite(input.subscriptionPriceOverride) &&
    input.subscriptionPriceOverride >= 0
      ? Math.round(input.subscriptionPriceOverride)
      : plan.price;

  const resolvedAdMode: 'none' | 'store' | 'developer' =
    input.adMode === 'store' || input.adMode === 'developer' ? input.adMode : 'none';
  const resolvedAdPlan =
    resolvedAdMode === 'store' && input.adPlan && AD_PLAN_CATALOG[input.adPlan]
      ? input.adPlan
      : null;
  const adDates = resolvedAdPlan
    ? addMonthsSqlDatetime(AD_PLAN_CATALOG[resolvedAdPlan].months)
    : null;
  const finalAdPrice =
    resolvedAdPlan &&
    typeof input.adPriceOverride === 'number' &&
    Number.isFinite(input.adPriceOverride) &&
    input.adPriceOverride >= 0
      ? Math.round(input.adPriceOverride)
      : resolvedAdPlan
        ? AD_PLAN_CATALOG[resolvedAdPlan].price
        : 0;

  const info = db
    .prepare(
      `INSERT INTO stores (
        store_code, user_id, owner_user_id, name, staff_password_hash, owner_password_hash, is_active, is_registered,
        subscription_plan, subscription_price, subscription_start_at, subscription_end_at,
        ad_mode, ad_plan, ad_price, ad_start_at, ad_end_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      storeCode,
      cleanUserId,
      cleanOwnerUserId,
      cleanName,
      passwordHash,
      ownerPasswordHash,
      input.planId,
      finalSubPrice,
      dates.start,
      dates.end,
      resolvedAdMode,
      resolvedAdPlan,
      finalAdPrice,
      adDates ? adDates.start : null,
      adDates ? adDates.end : null
    );

  const createdId = Number(info.lastInsertRowid);
  const createdRow = db
    .prepare(
      `SELECT s.*, 0 as product_count FROM stores s WHERE s.id = ?`
    )
    .get(createdId);
  return mapStoreAdmin(createdRow);
}

export function updateStoreDetails(
  storeId: number,
  input: {
    name: string;
    userId: string;
    newStaffPassword?: string;
    ownerUserId?: string;
    newOwnerPassword?: string;
    isActive?: boolean;
  }
): StoreAdminRecord | null {
  const existing = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
  if (!existing) return null;

  const cleanUser = input.userId.trim();
  const cleanOwnerUser =
    typeof input.ownerUserId === 'string'
      ? input.ownerUserId.trim()
      : existing.owner_user_id || '';

  validateStoreUserIdsUnique(cleanUser, cleanOwnerUser, storeId);

  const passwordHash =
    input.newStaffPassword && input.newStaffPassword.trim().length > 0
      ? hashPassword(input.newStaffPassword.trim())
      : existing.staff_password_hash;

  const ownerPasswordHash = !cleanOwnerUser
    ? ''
    : input.newOwnerPassword && input.newOwnerPassword.trim().length > 0
      ? hashPassword(input.newOwnerPassword.trim())
      : existing.owner_password_hash || '';

  const isActive =
    typeof input.isActive === 'boolean' ? (input.isActive ? 1 : 0) : existing.is_active;

  db.prepare(
    `UPDATE stores
     SET name = ?, user_id = ?, owner_user_id = ?, staff_password_hash = ?, owner_password_hash = ?, is_active = ?, is_registered = 1,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(
    input.name.trim(),
    cleanUser,
    cleanOwnerUser,
    passwordHash,
    ownerPasswordHash,
    isActive,
    storeId
  );

  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function updateStoreStaffPassword(
  storeId: number,
  newPassword: string
): { ok: boolean; store?: StorePublicInfo; error?: string } {
  const existing = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
  if (!existing) {
    return { ok: false, error: 'Toko tidak ditemukan.' };
  }
  if (existing.is_trial) {
    return { ok: false, error: 'Password Trial Account tidak dapat diubah.' };
  }
  const cleanPass = String(newPassword || '').trim();
  if (cleanPass.length < 4) {
    return { ok: false, error: 'Password pegawai baru minimal 4 karakter.' };
  }
  if (cleanPass.length > 100) {
    return { ok: false, error: 'Password pegawai maksimal 100 karakter.' };
  }

  const passwordHash = hashPassword(cleanPass);
  db.prepare(
    `UPDATE stores
     SET staff_password_hash = ?, is_registered = 1, updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(passwordHash, storeId);

  const updatedRow = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
  return { ok: true, store: mapStorePublic(updatedRow) };
}

export function setStoreActiveStatus(storeId: number, isActive: boolean): StoreAdminRecord | null {
  const info = db
    .prepare(
      `UPDATE stores SET is_active = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
    )
    .run(isActive ? 1 : 0, storeId);
  if (info.changes === 0) return null;
  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function expireStoreSubscriptionNow(storeId: number): StoreAdminRecord | null {
  const pastIso = new Date(Date.now() - 60_000).toISOString();
  const info = db
    .prepare(
      `UPDATE stores
       SET subscription_end_at = ?, updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    )
    .run(pastIso, storeId);
  if (info.changes === 0) return null;
  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function renewStoreSubscription(
  storeId: number,
  input: {
    name?: string;
    userId?: string;
    newStaffPassword?: string;
    ownerUserId?: string;
    newOwnerPassword?: string;
    planId: SubscriptionPlanId;
  }
): StoreAdminRecord | null {
  const existing = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
  if (!existing) return null;

  const plan = PLAN_CATALOG[input.planId];
  if (!plan) throw new Error('Paket langganan tidak valid.');

  const cleanName = input.name?.trim() || existing.name;
  const cleanUser = input.userId?.trim() || existing.user_id;
  const cleanOwnerUser =
    typeof input.ownerUserId === 'string'
      ? input.ownerUserId.trim()
      : existing.owner_user_id || '';

  validateStoreUserIdsUnique(cleanUser, cleanOwnerUser, storeId);

  const passwordHash =
    input.newStaffPassword && input.newStaffPassword.trim().length > 0
      ? hashPassword(input.newStaffPassword.trim())
      : existing.staff_password_hash;

  const ownerPasswordHash = !cleanOwnerUser
    ? ''
    : input.newOwnerPassword && input.newOwnerPassword.trim().length > 0
      ? hashPassword(input.newOwnerPassword.trim())
      : existing.owner_password_hash || '';

  const dates = addMonthsSqlDatetime(plan.months);

  // ONLY updates store details & subscription dates — preserves 100% of products, inventory, photos, logs!
  db.prepare(
    `UPDATE stores
     SET name = ?, user_id = ?, owner_user_id = ?, staff_password_hash = ?, owner_password_hash = ?,
         is_active = 1, is_registered = 1,
         subscription_plan = ?, subscription_price = ?,
         subscription_start_at = ?, subscription_end_at = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(
    cleanName,
    cleanUser,
    cleanOwnerUser,
    passwordHash,
    ownerPasswordHash,
    input.planId,
    plan.price,
    dates.start,
    dates.end,
    storeId
  );

  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function activateStoreAdPlan(
  storeId: number,
  planId: SubscriptionPlanId
): StoreAdminRecord | null {
  const existing = db.prepare(`SELECT id FROM stores WHERE id = ?`).get(storeId);
  if (!existing) return null;
  const plan = AD_PLAN_CATALOG[planId];
  if (!plan) throw new Error('Paket iklan toko tidak valid.');
  const dates = addMonthsSqlDatetime(plan.months);
  db.prepare(
    `UPDATE stores
     SET ad_mode = 'store', ad_plan = ?, ad_price = ?, ad_start_at = ?, ad_end_at = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(planId, plan.price, dates.start, dates.end, storeId);
  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function assignDeveloperAdMode(storeId: number): StoreAdminRecord | null {
  const existing = db.prepare(`SELECT id FROM stores WHERE id = ?`).get(storeId);
  if (!existing) return null;
  db.prepare(
    `UPDATE stores
     SET ad_mode = 'developer', ad_plan = NULL, ad_price = 0, ad_start_at = NULL, ad_end_at = NULL,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(storeId);
  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function resolveSafeVideoPath(fileName: string): string | null {
  const base = path.basename(fileName);
  if (!base || base !== fileName || base.includes('..')) return null;
  const resolved = path.resolve(VIDEO_UPLOAD_DIR, base);
  if (!resolved.startsWith(VIDEO_UPLOAD_DIR + path.sep)) return null;
  return resolved;
}

function removeVideoFileSilently(fileName: string): void {
  const target = resolveSafeVideoPath(fileName);
  if (target && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch {
      // ignore cleanup errors
    }
  }
}

export function normalizeAdPackageMonths(raw: unknown): number {
  const n = Number(raw);
  if (n === 1 || n === 3 || n === 6 || n === 12) return n;
  return 3;
}

export function computeAdExpiryIso(packageMonths: number): string {
  return addMonthsSqlDatetime(normalizeAdPackageMonths(packageMonths)).end;
}

export function purgeExpiredAds(): number {
  if (!tableExists('ad_videos') || !tableExists('ad_banners')) return 0;
  const nowIso = new Date().toISOString();

  const expiredVideos = db
    .prepare(
      `SELECT id, file_name FROM ad_videos
       WHERE expires_at IS NOT NULL AND expires_at != '' AND expires_at <= ?`
    )
    .all(nowIso) as Array<{ id: number; file_name: string }>;

  const expiredBanners = db
    .prepare(
      `SELECT id, file_name FROM ad_banners
       WHERE expires_at IS NOT NULL AND expires_at != '' AND expires_at <= ?`
    )
    .all(nowIso) as Array<{ id: number; file_name: string }>;

  if (expiredVideos.length === 0 && expiredBanners.length === 0) {
    return 0;
  }

  for (const v of expiredVideos) {
    removeVideoFileSilently(v.file_name);
  }
  for (const b of expiredBanners) {
    removeBannerFileSilently(b.file_name);
  }

  const runDelete = db.transaction(() => {
    const delVid = db.prepare(`DELETE FROM ad_videos WHERE id = ?`);
    for (const v of expiredVideos) {
      delVid.run(v.id);
    }
    const delBan = db.prepare(`DELETE FROM ad_banners WHERE id = ?`);
    for (const b of expiredBanners) {
      delBan.run(b.id);
    }
    if (tableExists('ad_brand_campaigns')) {
      db.prepare(
        `DELETE FROM ad_brand_campaigns
         WHERE expires_at IS NOT NULL AND expires_at != '' AND expires_at <= ?`
      ).run(nowIso);
    }
  });
  runDelete();

  return expiredVideos.length + expiredBanners.length;
}

function getDistinctActiveAdBrandKeys(
  ownerType: 'store' | 'developer',
  storeId: number | null
): Set<string> {
  const keys = new Set<string>();
  const scopeId = ownerType === 'store' ? storeId : null;
  const vRows = (
    ownerType === 'store'
      ? db.prepare(`SELECT DISTINCT brand_key FROM ad_videos WHERE owner_type = 'store' AND store_id = ?`).all(scopeId)
      : db.prepare(`SELECT DISTINCT brand_key FROM ad_videos WHERE owner_type = 'developer'`).all()
  ) as Array<{ brand_key: string }>;
  for (const r of vRows) keys.add(normalizeAdBrandKey(r.brand_key));

  const bRows = (
    ownerType === 'store'
      ? db.prepare(`SELECT DISTINCT brand_key FROM ad_banners WHERE owner_type = 'store' AND store_id = ?`).all(scopeId)
      : db.prepare(`SELECT DISTINCT brand_key FROM ad_banners WHERE owner_type = 'developer'`).all()
  ) as Array<{ brand_key: string }>;
  for (const r of bRows) keys.add(normalizeAdBrandKey(r.brand_key));

  if (tableExists('ad_brand_campaigns')) {
    const cRows = (
      ownerType === 'store'
        ? db.prepare(`SELECT DISTINCT brand_key FROM ad_brand_campaigns WHERE owner_type = 'store' AND store_id = ?`).all(scopeId)
        : db.prepare(`SELECT DISTINCT brand_key FROM ad_brand_campaigns WHERE owner_type = 'developer'`).all()
    ) as Array<{ brand_key: string }>;
    for (const r of cRows) keys.add(normalizeAdBrandKey(r.brand_key));
  }
  return keys;
}

function assertAdBrandLimitAvailable(
  ownerType: 'store' | 'developer',
  storeId: number | null,
  brandKey: string
): void {
  const existingKeys = getDistinctActiveAdBrandKeys(ownerType, storeId);
  if (!existingKeys.has(brandKey) && existingKeys.size >= MAX_AD_BRANDS) {
    throw new Error(`Maksimal ${MAX_AD_BRANDS} brand iklan aktif bersamaan telah tercapai.`);
  }
}

export function listAdBrandCampaigns(
  ownerType: 'store' | 'developer',
  storeId: number | null
): AdBrandCampaignSummary[] {
  purgeExpiredAds();
  const scopeId = ownerType === 'store' ? storeId : null;
  const videos = listAdVideos(ownerType, scopeId);
  const banners = listAdBanners(ownerType, scopeId);

  const map = new Map<string, AdBrandCampaignSummary>();
  if (tableExists('ad_brand_campaigns')) {
    const cRows = (
      ownerType === 'store'
        ? db
            .prepare(
              `SELECT * FROM ad_brand_campaigns WHERE owner_type = 'store' AND store_id = ? ORDER BY updated_at ASC`
            )
            .all(scopeId)
        : db
            .prepare(
              `SELECT * FROM ad_brand_campaigns WHERE owner_type = 'developer' ORDER BY updated_at ASC`
            )
            .all()
    ) as Array<any>;
    for (const c of cRows) {
      const k = normalizeAdBrandKey(c.brand_key, c.brand_name);
      map.set(k, {
        brandKey: k,
        brandName: c.brand_name || '',
        packageMonths: normalizeAdPackageMonths(c.package_months),
        expiresAt: c.expires_at || null,
        videoCount: 0,
        bannerCount: 0,
        updatedAt: c.updated_at || new Date().toISOString(),
      });
    }
  }

  for (const v of videos) {
    const k = normalizeAdBrandKey(v.brandKey, v.brandName);
    const prev = map.get(k);
    map.set(k, {
      brandKey: k,
      brandName: (v.brandName || prev?.brandName || '').trim(),
      packageMonths: normalizeAdPackageMonths(v.packageMonths ?? prev?.packageMonths),
      expiresAt: v.expiresAt ?? prev?.expiresAt ?? null,
      videoCount: (prev?.videoCount || 0) + 1,
      bannerCount: prev?.bannerCount || 0,
      updatedAt: prev?.updatedAt && prev.updatedAt > v.updatedAt ? prev.updatedAt : v.updatedAt,
    });
  }

  for (const b of banners) {
    const k = normalizeAdBrandKey(b.brandKey, b.brandName);
    const prev = map.get(k);
    map.set(k, {
      brandKey: k,
      brandName: (b.brandName || prev?.brandName || '').trim(),
      packageMonths: normalizeAdPackageMonths(b.packageMonths ?? prev?.packageMonths),
      expiresAt: b.expiresAt ?? prev?.expiresAt ?? null,
      videoCount: prev?.videoCount || 0,
      bannerCount: (prev?.bannerCount || 0) + 1,
      updatedAt: prev?.updatedAt && prev.updatedAt > b.updatedAt ? prev.updatedAt : b.updatedAt,
    });
  }

  return Array.from(map.values()).slice(0, MAX_AD_BRANDS);
}

export function upsertAdBrandCampaign(input: {
  ownerType: 'store' | 'developer';
  storeId: number | null;
  brandKey?: string;
  brandName: string;
  packageMonths?: number;
  expiresAt?: string | null;
}): AdBrandCampaignSummary {
  const scopeId = input.ownerType === 'store' ? input.storeId : null;
  const brandName = String(input.brandName || '').trim().slice(0, 80);
  if (!brandName) {
    throw new Error('Nama brand wajib diisi terlebih dahulu.');
  }
  const brandKey = normalizeAdBrandKey(input.brandKey, brandName);
  assertAdBrandLimitAvailable(input.ownerType, scopeId, brandKey);

  const packageMonths = normalizeAdPackageMonths(input.packageMonths);
  const expiresAt = input.expiresAt || computeAdExpiryIso(packageMonths);

  const tx = db.transaction(() => {
    const existing = (
      input.ownerType === 'store'
        ? db
            .prepare(
              `SELECT id FROM ad_brand_campaigns WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`
            )
            .get(scopeId, brandKey)
        : db
            .prepare(
              `SELECT id FROM ad_brand_campaigns WHERE owner_type = 'developer' AND brand_key = ?`
            )
            .get(brandKey)
    ) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE ad_brand_campaigns
         SET brand_name = ?, package_months = ?, expires_at = ?, updated_at = datetime('now', 'localtime')
         WHERE id = ?`
      ).run(brandName, packageMonths, expiresAt, existing.id);
    } else {
      db.prepare(
        `INSERT INTO ad_brand_campaigns (
           owner_type, store_id, brand_key, brand_name, package_months, expires_at
         ) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(input.ownerType, scopeId, brandKey, brandName, packageMonths, expiresAt);
    }

    if (input.ownerType === 'store') {
      db.prepare(
        `UPDATE ad_videos
         SET brand_name = ?, package_months = ?, expires_at = ?, updated_at = datetime('now', 'localtime')
         WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`
      ).run(brandName, packageMonths, expiresAt, scopeId, brandKey);
      db.prepare(
        `UPDATE ad_banners
         SET brand_name = ?, package_months = ?, expires_at = ?, updated_at = datetime('now', 'localtime')
         WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`
      ).run(brandName, packageMonths, expiresAt, scopeId, brandKey);
    } else {
      db.prepare(
        `UPDATE ad_videos
         SET brand_name = ?, package_months = ?, expires_at = ?, updated_at = datetime('now', 'localtime')
         WHERE owner_type = 'developer' AND brand_key = ?`
      ).run(brandName, packageMonths, expiresAt, brandKey);
      db.prepare(
        `UPDATE ad_banners
         SET brand_name = ?, package_months = ?, expires_at = ?, updated_at = datetime('now', 'localtime')
         WHERE owner_type = 'developer' AND brand_key = ?`
      ).run(brandName, packageMonths, expiresAt, brandKey);
    }
  });
  tx();

  const list = listAdBrandCampaigns(input.ownerType, scopeId);
  return (
    list.find((c) => c.brandKey === brandKey) || {
      brandKey,
      brandName,
      packageMonths,
      expiresAt,
      videoCount: 0,
      bannerCount: 0,
      updatedAt: new Date().toISOString(),
    }
  );
}

export function deleteAdBrandCampaign(
  ownerType: 'store' | 'developer',
  storeId: number | null,
  rawBrandKey: string
): boolean {
  const scopeId = ownerType === 'store' ? storeId : null;
  const brandKey = normalizeAdBrandKey(rawBrandKey);

  const videos = (
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT file_name FROM ad_videos WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`
          )
          .all(scopeId, brandKey)
      : db
          .prepare(`SELECT file_name FROM ad_videos WHERE owner_type = 'developer' AND brand_key = ?`)
          .all(brandKey)
  ) as Array<{ file_name: string }>;

  const banners = (
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT file_name FROM ad_banners WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`
          )
          .all(scopeId, brandKey)
      : db
          .prepare(`SELECT file_name FROM ad_banners WHERE owner_type = 'developer' AND brand_key = ?`)
          .all(brandKey)
  ) as Array<{ file_name: string }>;

  for (const v of videos) removeVideoFileSilently(v.file_name);
  for (const b of banners) removeBannerFileSilently(b.file_name);

  let removed = false;
  const tx = db.transaction(() => {
    if (ownerType === 'store') {
      const r1 = db
        .prepare(`DELETE FROM ad_videos WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`)
        .run(scopeId, brandKey);
      const r2 = db
        .prepare(`DELETE FROM ad_banners WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`)
        .run(scopeId, brandKey);
      const r3 = db
        .prepare(`DELETE FROM ad_brand_campaigns WHERE owner_type = 'store' AND store_id = ? AND brand_key = ?`)
        .run(scopeId, brandKey);
      removed = r1.changes > 0 || r2.changes > 0 || r3.changes > 0;
    } else {
      const r1 = db
        .prepare(`DELETE FROM ad_videos WHERE owner_type = 'developer' AND brand_key = ?`)
        .run(brandKey);
      const r2 = db
        .prepare(`DELETE FROM ad_banners WHERE owner_type = 'developer' AND brand_key = ?`)
        .run(brandKey);
      const r3 = db
        .prepare(`DELETE FROM ad_brand_campaigns WHERE owner_type = 'developer' AND brand_key = ?`)
        .run(brandKey);
      removed = r1.changes > 0 || r2.changes > 0 || r3.changes > 0;
    }
  });
  tx();
  return removed;
}

function mapAdVideo(row: any): AdVideoRecord {
  return {
    id: row.id,
    ownerType: row.owner_type,
    storeId: row.store_id ?? null,
    brandKey: normalizeAdBrandKey(row.brand_key, row.brand_name),
    slotNumber: Number(row.slot_number),
    videoUrl: `/api/videos/${encodeURIComponent(row.file_name)}`,
    mimeType: row.mime_type,
    durationSeconds: Number(row.duration_seconds ?? 0),
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    brandName: row.brand_name || '',
    packageMonths: Number(row.package_months || 3),
    expiresAt: row.expires_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function resolveSafeBannerPath(fileName: string): string | null {
  const base = path.basename(fileName);
  if (!base || base !== fileName || base.includes('..')) return null;
  const resolved = path.resolve(BANNER_UPLOAD_DIR, base);
  if (!resolved.startsWith(BANNER_UPLOAD_DIR + path.sep)) return null;
  return resolved;
}

function removeBannerFileSilently(fileName: string): void {
  const target = resolveSafeBannerPath(fileName);
  if (target && fs.existsSync(target)) {
    try {
      fs.unlinkSync(target);
    } catch {
      // ignore cleanup errors
    }
  }
}

function mapAdBanner(row: any): AdBannerRecord {
  return {
    id: row.id,
    ownerType: row.owner_type,
    storeId: row.store_id ?? null,
    brandKey: normalizeAdBrandKey(row.brand_key, row.brand_name),
    slotNumber: Number(row.slot_number),
    imageUrl: `/api/banners/${encodeURIComponent(row.file_name)}`,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    brandName: row.brand_name || '',
    packageMonths: Number(row.package_months || 3),
    expiresAt: row.expires_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listAdBanners(
  ownerType: 'store' | 'developer',
  storeId: number | null
): AdBannerRecord[] {
  purgeExpiredAds();
  const rows =
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT * FROM ad_banners WHERE owner_type = 'store' AND store_id = ? ORDER BY updated_at ASC, slot_number ASC`
          )
          .all(storeId)
      : db
          .prepare(
            `SELECT * FROM ad_banners WHERE owner_type = 'developer' ORDER BY updated_at ASC, slot_number ASC`
          )
          .all();
  return rows.map(mapAdBanner);
}

export function upsertAdBanner(input: {
  ownerType: 'store' | 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
}): AdBannerRecord {
  const scopeId = input.ownerType === 'store' ? input.storeId : null;
  const packageMonths = normalizeAdPackageMonths(input.packageMonths);
  const expiresAt = input.expiresAt || computeAdExpiryIso(packageMonths);
  const brandName = (input.brandName || '').trim().slice(0, 80);
  const brandKey = normalizeAdBrandKey(input.brandKey, brandName);
  assertAdBrandLimitAvailable(input.ownerType, scopeId, brandKey);

  const existing = (
    input.ownerType === 'store'
      ? db
          .prepare(
            `SELECT id, file_name FROM ad_banners WHERE owner_type = 'store' AND store_id = ? AND brand_key = ? AND slot_number = ?`
          )
          .get(scopeId, brandKey, input.slotNumber)
      : db
          .prepare(
            `SELECT id, file_name FROM ad_banners WHERE owner_type = 'developer' AND brand_key = ? AND slot_number = ?`
          )
          .get(brandKey, input.slotNumber)
  ) as { id: number; file_name: string } | undefined;

  if (existing) {
    removeBannerFileSilently(existing.file_name);
    db.prepare(
      `UPDATE ad_banners
       SET file_name = ?, mime_type = ?, file_size_bytes = ?, brand_name = ?, package_months = ?, expires_at = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(
      input.fileName,
      input.mimeType,
      input.fileSizeBytes,
      brandName,
      packageMonths,
      expiresAt,
      existing.id
    );
    const updated = db.prepare(`SELECT * FROM ad_banners WHERE id = ?`).get(existing.id);
    return mapAdBanner(updated);
  }

  const info = db
    .prepare(
      `INSERT INTO ad_banners (
         owner_type, store_id, brand_key, slot_number, file_name, mime_type, file_size_bytes,
         brand_name, package_months, expires_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.ownerType,
      scopeId,
      brandKey,
      input.slotNumber,
      input.fileName,
      input.mimeType,
      input.fileSizeBytes,
      brandName,
      packageMonths,
      expiresAt
    );
  const created = db.prepare(`SELECT * FROM ad_banners WHERE id = ?`).get(info.lastInsertRowid);
  return mapAdBanner(created);
}

export function deleteAdBannerSlot(
  ownerType: 'store' | 'developer',
  storeId: number | null,
  slotNumber: number,
  rawBrandKey?: string
): boolean {
  const brandKey = normalizeAdBrandKey(rawBrandKey);
  const existing = (
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT id, file_name FROM ad_banners WHERE owner_type = 'store' AND store_id = ? AND brand_key = ? AND slot_number = ?`
          )
          .get(storeId, brandKey, slotNumber)
      : db
          .prepare(
            `SELECT id, file_name FROM ad_banners WHERE owner_type = 'developer' AND brand_key = ? AND slot_number = ?`
          )
          .get(brandKey, slotNumber)
  ) as { id: number; file_name: string } | undefined;

  if (!existing) return false;
  removeBannerFileSilently(existing.file_name);
  db.prepare(`DELETE FROM ad_banners WHERE id = ?`).run(existing.id);
  return true;
}

export function listAdVideos(
  ownerType: 'store' | 'developer',
  storeId: number | null
): AdVideoRecord[] {
  purgeExpiredAds();
  const rows =
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT * FROM ad_videos WHERE owner_type = 'store' AND store_id = ? ORDER BY updated_at ASC, slot_number ASC`
          )
          .all(storeId)
      : db
          .prepare(
            `SELECT * FROM ad_videos WHERE owner_type = 'developer' ORDER BY updated_at ASC, slot_number ASC`
          )
          .all();
  return rows.map(mapAdVideo);
}

export function upsertAdVideo(input: {
  ownerType: 'store' | 'developer';
  storeId: number | null;
  brandKey?: string;
  slotNumber: number;
  title: string;
  fileName: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  brandName?: string;
  packageMonths?: number;
  expiresAt?: string | null;
}): AdVideoRecord {
  const scopeId = input.ownerType === 'store' ? input.storeId : null;
  const packageMonths = normalizeAdPackageMonths(input.packageMonths);
  const expiresAt = input.expiresAt || computeAdExpiryIso(packageMonths);
  const brandName = (input.brandName || '').trim().slice(0, 80);
  const brandKey = normalizeAdBrandKey(input.brandKey, brandName);
  assertAdBrandLimitAvailable(input.ownerType, scopeId, brandKey);

  const existing = (
    input.ownerType === 'store'
      ? db
          .prepare(
            `SELECT id, file_name FROM ad_videos WHERE owner_type = 'store' AND store_id = ? AND brand_key = ? AND slot_number = ?`
          )
          .get(scopeId, brandKey, input.slotNumber)
      : db
          .prepare(
            `SELECT id, file_name FROM ad_videos WHERE owner_type = 'developer' AND brand_key = ? AND slot_number = ?`
          )
          .get(brandKey, input.slotNumber)
  ) as { id: number; file_name: string } | undefined;

  if (existing) {
    removeVideoFileSilently(existing.file_name);
    db.prepare(
      `UPDATE ad_videos
       SET title = ?, file_name = ?, mime_type = ?, duration_seconds = ?, file_size_bytes = ?,
           brand_name = ?, package_months = ?, expires_at = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(
      input.title,
      input.fileName,
      input.mimeType,
      input.durationSeconds,
      input.fileSizeBytes,
      brandName,
      packageMonths,
      expiresAt,
      existing.id
    );
    const updated = db.prepare(`SELECT * FROM ad_videos WHERE id = ?`).get(existing.id);
    return mapAdVideo(updated);
  }

  const info = db
    .prepare(
      `INSERT INTO ad_videos (
         owner_type, store_id, brand_key, slot_number, title, file_name, mime_type, duration_seconds, file_size_bytes,
         brand_name, package_months, expires_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.ownerType,
      scopeId,
      brandKey,
      input.slotNumber,
      input.title,
      input.fileName,
      input.mimeType,
      input.durationSeconds,
      input.fileSizeBytes,
      brandName,
      packageMonths,
      expiresAt
    );
  const created = db.prepare(`SELECT * FROM ad_videos WHERE id = ?`).get(info.lastInsertRowid);
  return mapAdVideo(created);
}

export function deleteAdVideoSlot(
  ownerType: 'store' | 'developer',
  storeId: number | null,
  slotNumber: number,
  rawBrandKey?: string
): boolean {
  const brandKey = normalizeAdBrandKey(rawBrandKey);
  const existing = (
    ownerType === 'store'
      ? db
          .prepare(
            `SELECT id, file_name FROM ad_videos WHERE owner_type = 'store' AND store_id = ? AND brand_key = ? AND slot_number = ?`
          )
          .get(storeId, brandKey, slotNumber)
      : db
          .prepare(
            `SELECT id, file_name FROM ad_videos WHERE owner_type = 'developer' AND brand_key = ? AND slot_number = ?`
          )
          .get(brandKey, slotNumber)
  ) as { id: number; file_name: string } | undefined;

  if (!existing) return false;
  removeVideoFileSilently(existing.file_name);
  db.prepare(`DELETE FROM ad_videos WHERE id = ?`).run(existing.id);
  return true;
}

export function getHomeAdVideos(storeId: number | null): HomeAdsPayload {
  purgeExpiredAds();
  let chosenVideos: AdVideoRecord[] = [];
  let chosenBanners: AdBannerRecord[] = [];
  let adSource: 'store' | 'developer' | 'none' = 'none';

  if (storeId && Number.isInteger(storeId)) {
    const storeRow = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
    if (storeRow && isAdPackageValid(storeRow)) {
      const storeVideos = listAdVideos('store', storeId);
      const storeBanners = listAdBanners('store', storeId);
      if (storeVideos.length > 0 || storeBanners.length > 0) {
        chosenVideos = storeVideos;
        chosenBanners = storeBanners;
        adSource = 'store';
      }
    }
  }

  if (chosenVideos.length === 0 && chosenBanners.length === 0) {
    const devVideos = listAdVideos('developer', null);
    const devBanners = listAdBanners('developer', null);
    if (devVideos.length > 0 || devBanners.length > 0) {
      chosenVideos = devVideos;
      chosenBanners = devBanners;
      adSource = 'developer';
    }
  }

  if (chosenVideos.length === 0 && chosenBanners.length === 0) {
    return {
      hasAds: false,
      hasVideoAds: false,
      hasBannerAds: false,
      adSource: 'none',
      topVideos: [],
      bottomVideos: [],
      banners: [],
    };
  }

  chosenVideos = interleaveAdsFairlyByBrand(chosenVideos);
  chosenBanners = interleaveAdsFairlyByBrand(chosenBanners);

  const topSlotVideos = chosenVideos.filter((v) => v.slotNumber <= 5);
  const bottomSlotVideos = chosenVideos.filter((v) => v.slotNumber >= 6);

  let topVideos = topSlotVideos;
  let bottomVideos = bottomSlotVideos;

  if (topVideos.length > 0 && bottomVideos.length === 0 && chosenVideos.length >= 2) {
    const mid = Math.ceil(chosenVideos.length / 2);
    topVideos = chosenVideos.slice(0, mid);
    bottomVideos = chosenVideos.slice(mid);
  } else if (bottomVideos.length > 0 && topVideos.length === 0 && chosenVideos.length >= 2) {
    const mid = Math.ceil(chosenVideos.length / 2);
    topVideos = chosenVideos.slice(0, mid);
    bottomVideos = chosenVideos.slice(mid);
  }

  return {
    hasAds: true,
    hasVideoAds: chosenVideos.length > 0,
    hasBannerAds: chosenBanners.length > 0,
    adSource,
    topVideos,
    bottomVideos,
    banners: chosenBanners,
  };
}

export function deleteStorePermanently(storeId: number): boolean {
  const storeVideos = db
    .prepare(`SELECT file_name FROM ad_videos WHERE store_id = ?`)
    .all(storeId) as Array<{ file_name: string }>;
  for (const v of storeVideos) {
    removeVideoFileSilently(v.file_name);
  }
  const storeBanners = db
    .prepare(`SELECT file_name FROM ad_banners WHERE store_id = ?`)
    .all(storeId) as Array<{ file_name: string }>;
  for (const b of storeBanners) {
    removeBannerFileSilently(b.file_name);
  }
  const info = db.prepare(`DELETE FROM stores WHERE id = ?`).run(storeId);
  return info.changes > 0;
}

// --- STORE-SCOPED PRODUCT QUERIES ---

export function computeDiscountedPricing(input: {
  originalPrice?: number;
  discountType?: DiscountType | string;
  discountValue?: number;
  storePriceFallback?: number;
}): {
  originalPrice: number;
  discountType: DiscountType;
  discountValue: number;
  storePrice: number;
} {
  const baseOriginal = Math.max(
    0,
    Math.round(Number(input.originalPrice ?? input.storePriceFallback ?? 0) || 0)
  );
  const rawType = String(input.discountType || 'none').trim().toLowerCase();
  const discountType: DiscountType =
    rawType === 'percent' || rawType === 'nominal' ? rawType : 'none';
  const rawVal = Math.max(0, Math.round(Number(input.discountValue) || 0));

  if (discountType === 'percent') {
    const clampedPct = Math.min(100, rawVal);
    const storePrice = Math.max(0, Math.round((baseOriginal * (100 - clampedPct)) / 100));
    return {
      originalPrice: baseOriginal,
      discountType: clampedPct > 0 ? 'percent' : 'none',
      discountValue: clampedPct,
      storePrice,
    };
  }
  if (discountType === 'nominal') {
    const clampedNom = Math.min(baseOriginal, rawVal);
    const storePrice = Math.max(0, baseOriginal - clampedNom);
    return {
      originalPrice: baseOriginal,
      discountType: clampedNom > 0 ? 'nominal' : 'none',
      discountValue: clampedNom,
      storePrice,
    };
  }
  return {
    originalPrice: baseOriginal,
    discountType: 'none',
    discountValue: 0,
    storePrice: baseOriginal,
  };
}

function mapProductRow(row: any): ProductRecord {
  const storePrice = Number(row.store_price ?? 0);
  const originalPrice =
    Number(row.original_price ?? 0) > 0 ? Number(row.original_price) : storePrice;
  const rawType = String(row.discount_type || 'none').toLowerCase();
  const discountType: DiscountType =
    rawType === 'percent' || rawType === 'nominal' ? rawType : 'none';
  const discountValue = Number(row.discount_value ?? 0);

  return {
    id: row.id,
    storeId: row.store_id,
    categorySlug: row.category_slug as CategorySlug,
    name: row.name,
    brand: row.brand,
    variant: row.variant,
    sizeVolume: row.size_volume,
    barcode: row.barcode,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    description: row.description ?? '',
    composition: row.composition ?? '',
    specifications: row.specifications ?? '',
    benefits: row.benefits ?? '',
    usageInstructions: row.usage_instructions ?? '',
    ageRecommendation: row.age_recommendation ?? '',
    verifiedSource: row.verified_source ?? '',
    aiVerified: Boolean(row.ai_verified),
    aiPriceTier:
      row.ai_price_tier === 'GOLD' ||
      row.ai_price_tier === 'PLATINUM' ||
      row.ai_price_tier === 'PREMIUM'
        ? (row.ai_price_tier as PriceTier)
        : null,
    competitorPriceNote: row.competitor_price_note ?? '',
    primaryPhotoUrl: row.primary_photo_url ?? '',
    frontPackagingUrl: row.front_packaging_url ?? '',
    backPackagingUrl: row.back_packaging_url ?? '',
    originalPrice,
    discountType,
    discountValue,
    storePrice,
    stockQty: Number(row.stock_qty ?? 0),
  };
}

export function assignCategoryPriceTiers(products: ProductRecord[]): ProductRecord[] {
  if (products.length === 0) return [];
  const sorted = [...products].sort((a, b) => a.storePrice - b.storePrice);

  const minPrice = sorted[0].storePrice;
  const maxPrice = sorted[sorted.length - 1].storePrice;
  const span = maxPrice - minPrice;

  return sorted.map((p, index) => {
    // Prefer AI competitor-based classification when available
    if (p.aiPriceTier) {
      return { ...p, priceTier: p.aiPriceTier };
    }
    let tier: PriceTier;
    if (sorted.length === 1 || span === 0) {
      tier = 'GOLD';
    } else if (sorted.length === 2) {
      tier = index === 0 ? 'GOLD' : 'PREMIUM';
    } else {
      const ratio = (p.storePrice - minPrice) / span;
      if (ratio <= 0.333 || index === 0) {
        tier = 'GOLD';
      } else if (ratio >= 0.667 || index === sorted.length - 1) {
        tier = 'PREMIUM';
      } else {
        tier = 'PLATINUM';
      }
    }
    return { ...p, priceTier: tier };
  });
}

const BASE_PRODUCT_SELECT = `
  SELECT
    p.id, p.store_id, p.category_slug, p.name, p.brand, p.variant, p.size_volume, p.barcode, p.is_active,
    p.created_at, p.updated_at,
    ps.description, ps.composition, ps.specifications, ps.benefits,
    ps.usage_instructions, ps.age_recommendation, ps.verified_source, ps.ai_verified,
    ps.ai_price_tier, ps.competitor_price_note,
    pp.primary_photo_url, pp.front_packaging_url, pp.back_packaging_url,
    si.original_price, si.discount_type, si.discount_value, si.store_price, si.stock_qty
  FROM products p
  LEFT JOIN product_specs ps ON ps.product_id = p.id
  LEFT JOIN product_photos pp ON pp.product_id = p.id
  LEFT JOIN store_inventory si ON si.product_id = p.id
`;

export function getProductsByCategory(
  storeId: number,
  categorySlug: string,
  includeInactive = false
): ProductRecord[] {
  const rows = db
    .prepare(
      `${BASE_PRODUCT_SELECT}
       WHERE p.store_id = ? AND p.category_slug = ? ${includeInactive ? '' : 'AND p.is_active = 1'}
       ORDER BY si.store_price ASC, p.id ASC`
    )
    .all(storeId, categorySlug);

  return assignCategoryPriceTiers(rows.map(mapProductRow));
}

export function getAllProducts(storeId: number, includeInactive = true): ProductRecord[] {
  const rows = db
    .prepare(
      `${BASE_PRODUCT_SELECT}
       WHERE p.store_id = ? ${includeInactive ? '' : 'AND p.is_active = 1'}
       ORDER BY p.category_slug ASC, si.store_price ASC, p.id ASC`
    )
    .all(storeId);

  const mapped = rows.map(mapProductRow);
  const byCategory = new Map<string, ProductRecord[]>();
  for (const item of mapped) {
    const list = byCategory.get(item.categorySlug) ?? [];
    list.push(item);
    byCategory.set(item.categorySlug, list);
  }
  const tiered: ProductRecord[] = [];
  for (const list of byCategory.values()) {
    tiered.push(...assignCategoryPriceTiers(list));
  }
  return tiered;
}

export function searchProducts(storeId: number, query: string): ProductRecord[] {
  const term = `%${query.trim().toLowerCase()}%`;
  const rows = db
    .prepare(
      `${BASE_PRODUCT_SELECT}
       WHERE p.store_id = ? AND p.is_active = 1 AND (
         LOWER(p.name) LIKE ? OR
         LOWER(p.brand) LIKE ? OR
         LOWER(p.variant) LIKE ? OR
         LOWER(ps.description) LIKE ? OR
         LOWER(ps.benefits) LIKE ? OR
         LOWER(p.barcode) LIKE ?
       )
       ORDER BY si.store_price ASC, p.id ASC`
    )
    .all(storeId, term, term, term, term, term, term);

  return rows.map(mapProductRow);
}

export function getProductsByIds(storeId: number, ids: number[]): ProductRecord[] {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(
      `${BASE_PRODUCT_SELECT}
       WHERE p.store_id = ? AND p.id IN (${placeholders}) AND p.is_active = 1`
    )
    .all(storeId, ...ids);
  return rows.map(mapProductRow);
}

export function getProductById(storeId: number, id: number): ProductRecord | null {
  const row = db
    .prepare(`${BASE_PRODUCT_SELECT} WHERE p.store_id = ? AND p.id = ?`)
    .get(storeId, id);
  return row ? mapProductRow(row) : null;
}

export interface ProductUpsertInput {
  storeId: number;
  categorySlug: CategorySlug;
  name: string;
  brand: string;
  variant: string;
  sizeVolume: string;
  barcode: string;
  description: string;
  composition: string;
  specifications: string;
  benefits: string;
  usageInstructions: string;
  ageRecommendation: string;
  verifiedSource: string;
  aiVerified: boolean;
  aiPriceTier?: PriceTier | null;
  competitorPriceNote?: string;
  primaryPhotoUrl: string;
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePrice: number;
  stockQty: number;
}

export function createProduct(input: ProductUpsertInput): ProductRecord {
  const pricing = computeDiscountedPricing({
    originalPrice: input.originalPrice,
    discountType: input.discountType,
    discountValue: input.discountValue,
    storePriceFallback: input.storePrice,
  });

  const runCreate = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO products (store_id, category_slug, name, brand, variant, size_volume, barcode, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        input.storeId,
        input.categorySlug,
        input.name,
        input.brand,
        input.variant,
        input.sizeVolume,
        input.barcode
      );
    const productId = Number(info.lastInsertRowid);

    db.prepare(
      `INSERT INTO product_specs (
        product_id, description, composition, specifications, benefits,
        usage_instructions, age_recommendation, verified_source, ai_verified,
        ai_price_tier, competitor_price_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      productId,
      input.description,
      input.composition,
      input.specifications,
      input.benefits,
      input.usageInstructions,
      input.ageRecommendation,
      input.verifiedSource,
      input.aiVerified ? 1 : 0,
      input.aiPriceTier ?? null,
      input.competitorPriceNote ?? ''
    );

    db.prepare(
      `INSERT INTO product_photos (product_id, primary_photo_url, front_packaging_url, back_packaging_url)
       VALUES (?, ?, ?, ?)`
    ).run(
      productId,
      input.primaryPhotoUrl,
      input.frontPackagingUrl,
      input.backPackagingUrl
    );

    db.prepare(
      `INSERT INTO store_inventory (product_id, original_price, discount_type, discount_value, store_price, stock_qty)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      productId,
      pricing.originalPrice,
      pricing.discountType,
      pricing.discountValue,
      pricing.storePrice,
      input.stockQty
    );

    return productId;
  });

  const createdId = runCreate();
  return getProductById(input.storeId, createdId)!;
}

export function updateProduct(id: number, input: ProductUpsertInput): ProductRecord | null {
  const existing = getProductById(input.storeId, id);
  if (!existing) return null;

  const pricing = computeDiscountedPricing({
    originalPrice: input.originalPrice,
    discountType: input.discountType,
    discountValue: input.discountValue,
    storePriceFallback: input.storePrice,
  });

  const runUpdate = db.transaction(() => {
    db.prepare(
      `UPDATE products
       SET category_slug = ?, name = ?, brand = ?, variant = ?, size_volume = ?, barcode = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ? AND store_id = ?`
    ).run(
      input.categorySlug,
      input.name,
      input.brand,
      input.variant,
      input.sizeVolume,
      input.barcode,
      id,
      input.storeId
    );

    db.prepare(
      `UPDATE product_specs
       SET description = ?, composition = ?, specifications = ?, benefits = ?,
           usage_instructions = ?, age_recommendation = ?, verified_source = ?, ai_verified = ?,
           ai_price_tier = ?, competitor_price_note = ?,
           updated_at = datetime('now', 'localtime')
       WHERE product_id = ?`
    ).run(
      input.description,
      input.composition,
      input.specifications,
      input.benefits,
      input.usageInstructions,
      input.ageRecommendation,
      input.verifiedSource,
      input.aiVerified ? 1 : 0,
      input.aiPriceTier ?? existing.aiPriceTier ?? null,
      input.competitorPriceNote ?? existing.competitorPriceNote ?? '',
      id
    );

    db.prepare(
      `UPDATE product_photos
       SET primary_photo_url = ?, front_packaging_url = ?, back_packaging_url = ?,
           updated_at = datetime('now', 'localtime')
       WHERE product_id = ?`
    ).run(
      input.primaryPhotoUrl,
      input.frontPackagingUrl,
      input.backPackagingUrl,
      id
    );

    db.prepare(
      `UPDATE store_inventory
       SET original_price = ?, discount_type = ?, discount_value = ?, store_price = ?, stock_qty = ?,
           updated_at = datetime('now', 'localtime')
       WHERE product_id = ?`
    ).run(
      pricing.originalPrice,
      pricing.discountType,
      pricing.discountValue,
      pricing.storePrice,
      input.stockQty,
      id
    );
  });

  runUpdate();
  return getProductById(input.storeId, id);
}

export function updateProductInventory(
  storeId: number,
  id: number,
  storePrice: number,
  stockQty: number,
  discountInput?: {
    originalPrice?: number;
    discountType?: DiscountType;
    discountValue?: number;
  }
): ProductRecord | null {
  const existing = getProductById(storeId, id);
  if (!existing) return null;

  const pricing = computeDiscountedPricing({
    originalPrice: discountInput?.originalPrice ?? storePrice,
    discountType: discountInput?.discountType ?? 'none',
    discountValue: discountInput?.discountValue ?? 0,
    storePriceFallback: storePrice,
  });

  db.prepare(
    `UPDATE store_inventory
     SET original_price = ?, discount_type = ?, discount_value = ?, store_price = ?, stock_qty = ?,
         updated_at = datetime('now', 'localtime')
     WHERE product_id = ?`
  ).run(
    pricing.originalPrice,
    pricing.discountType,
    pricing.discountValue,
    pricing.storePrice,
    stockQty,
    id
  );

  return getProductById(storeId, id);
}

export function deleteProduct(storeId: number, id: number): boolean {
  const info = db.prepare(`DELETE FROM products WHERE id = ? AND store_id = ?`).run(id, storeId);
  return info.changes > 0;
}

// --- STORE-SCOPED ACTIVITY, RATINGS & DASHBOARD ---

export function logActivity(
  storeId: number,
  sessionId: string,
  actionType: string,
  targetId: number | null = null,
  metadata: Record<string, unknown> = {}
): void {
  db.prepare(
    `INSERT INTO activity_logs (store_id, session_id, action_type, target_id, metadata_json)
     VALUES (?, ?, ?, ?, ?)`
  ).run(storeId, sessionId, actionType, targetId, JSON.stringify(metadata));
}

export function logSearchHistory(
  storeId: number,
  sessionId: string,
  queryText: string,
  categorySlug: string,
  resultCount: number
): void {
  db.prepare(
    `INSERT INTO search_comparison_history (store_id, session_id, event_type, query_text, category_slug, result_count)
     VALUES (?, ?, 'search', ?, ?, ?)`
  ).run(storeId, sessionId, queryText.trim(), categorySlug, resultCount);
}

export function logComparisonHistory(
  storeId: number,
  sessionId: string,
  productIds: number[],
  userNeeds: Record<string, unknown>,
  aiSummary: string
): void {
  db.prepare(
    `INSERT INTO search_comparison_history (
       store_id, session_id, event_type, compared_product_ids, user_needs_json, ai_recommendation_summary
     ) VALUES (?, ?, 'compare', ?, ?, ?)`
  ).run(storeId, sessionId, JSON.stringify(productIds), JSON.stringify(userNeeds), aiSummary);
}

export function saveCustomerRating(
  storeId: number,
  sessionId: string,
  rating: 1 | 2 | 3
): { saved: boolean; duplicate: boolean } {
  const existing = db
    .prepare(`SELECT id FROM customer_ratings WHERE store_id = ? AND session_id = ?`)
    .get(storeId, sessionId);
  if (existing) {
    return { saved: false, duplicate: true };
  }
  db.prepare(`INSERT INTO customer_ratings (store_id, session_id, rating) VALUES (?, ?, ?)`).run(
    storeId,
    sessionId,
    rating
  );
  logActivity(storeId, sessionId, 'submit_rating', null, { rating });
  return { saved: true, duplicate: false };
}

export function hasSessionRated(storeId: number, sessionId: string): boolean {
  const row = db
    .prepare(`SELECT id FROM customer_ratings WHERE store_id = ? AND session_id = ?`)
    .get(storeId, sessionId);
  return Boolean(row);
}

function getDateFilterSql(filter: ReportDateFilter, customDate: string): { clause: string; params: string[] } {
  const localDateExpr = `CASE WHEN created_at LIKE '%Z' THEN date(created_at, 'localtime') ELSE date(created_at) END`;
  const localMonthExpr = `CASE WHEN created_at LIKE '%Z' THEN strftime('%Y-%m', created_at, 'localtime') ELSE strftime('%Y-%m', created_at) END`;
  if (filter === 'today') {
    return { clause: `${localDateExpr} = date('now', 'localtime')`, params: [] };
  }
  if (filter === 'week') {
    return { clause: `${localDateExpr} >= date('now', 'localtime', '-6 days')`, params: [] };
  }
  if (filter === 'month') {
    return { clause: `${localMonthExpr} = strftime('%Y-%m', 'now', 'localtime')`, params: [] };
  }
  if (filter === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(customDate)) {
    return { clause: `${localDateExpr} = ?`, params: [customDate] };
  }
  return { clause: `1 = 1`, params: [] };
}

export function getDashboardReport(
  storeId: number,
  filter: ReportDateFilter,
  customDate = ''
): any {
  const { clause, params } = getDateFilterSql(filter, customDate);

  const sessionsRow = db
    .prepare(
      `SELECT COUNT(DISTINCT session_id) as cnt FROM activity_logs WHERE store_id = ? AND ${clause}`
    )
    .get(storeId, ...params) as { cnt: number };

  const viewsRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM activity_logs WHERE store_id = ? AND action_type = 'product_view' AND ${clause}`
    )
    .get(storeId, ...params) as { cnt: number };

  const searchesRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM search_comparison_history WHERE store_id = ? AND event_type = 'search' AND ${clause}`
    )
    .get(storeId, ...params) as { cnt: number };

  const comparisonsRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM search_comparison_history WHERE store_id = ? AND event_type = 'compare' AND ${clause}`
    )
    .get(storeId, ...params) as { cnt: number };

  const zeroResultSearches = db
    .prepare(
      `SELECT query_text as queryText, COUNT(*) as searchCount, MAX(created_at) as lastSearchedAt
       FROM search_comparison_history
       WHERE store_id = ? AND event_type = 'search' AND result_count = 0 AND query_text != '' AND ${clause}
       GROUP BY LOWER(query_text)
       ORDER BY searchCount DESC, lastSearchedAt DESC
       LIMIT 15`
    )
    .all(storeId, ...params);

  const comparisonRows = db
    .prepare(
      `SELECT compared_product_ids FROM search_comparison_history WHERE store_id = ? AND event_type = 'compare' AND ${clause}`
    )
    .all(storeId, ...params) as Array<{ compared_product_ids: string }>;

  const compareCountMap = new Map<number, number>();
  for (const row of comparisonRows) {
    try {
      const ids = JSON.parse(row.compared_product_ids) as number[];
      for (const pid of ids) {
        compareCountMap.set(pid, (compareCountMap.get(pid) ?? 0) + 1);
      }
    } catch {
      // ignore malformed
    }
  }

  const viewRows = db
    .prepare(
      `SELECT target_id, COUNT(*) as cnt FROM activity_logs
       WHERE store_id = ? AND action_type = 'product_view' AND target_id IS NOT NULL AND ${clause}
       GROUP BY target_id`
    )
    .all(storeId, ...params) as Array<{ target_id: number; cnt: number }>;

  const viewCountMap = new Map<number, number>();
  for (const row of viewRows) {
    viewCountMap.set(row.target_id, row.cnt);
  }

  const allProducts = getAllProducts(storeId, true);
  const productReport = allProducts
    .map((p) => ({
      productId: p.id,
      name: p.name,
      brand: p.brand,
      categorySlug: p.categorySlug,
      storePrice: p.storePrice,
      stockQty: p.stockQty,
      viewCount: viewCountMap.get(p.id) ?? 0,
      compareCount: compareCountMap.get(p.id) ?? 0,
    }))
    .sort((a, b) => b.compareCount + b.viewCount - (a.compareCount + a.viewCount));

  const mostComparedProducts = [...productReport]
    .filter((p) => p.compareCount > 0)
    .sort((a, b) => b.compareCount - a.compareCount)
    .slice(0, 6)
    .map((p) => ({
      productId: p.productId,
      name: p.name,
      brand: p.brand,
      compareCount: p.compareCount,
    }));

  const ratingCounts = db
    .prepare(
      `SELECT rating, COUNT(*) as cnt FROM customer_ratings WHERE store_id = ? AND ${clause} GROUP BY rating`
    )
    .all(storeId, ...params) as Array<{ rating: number; cnt: number }>;

  let star1Count = 0;
  let star2Count = 0;
  let star3Count = 0;
  for (const row of ratingCounts) {
    if (row.rating === 1) star1Count = row.cnt;
    if (row.rating === 2) star2Count = row.cnt;
    if (row.rating === 3) star3Count = row.cnt;
  }
  const totalRatings = star1Count + star2Count + star3Count;
  const pct = (n: number) => (totalRatings > 0 ? Math.round((n / totalRatings) * 1000) / 10 : 0);
  const averageRating =
    totalRatings > 0
      ? Math.round(((star1Count * 1 + star2Count * 2 + star3Count * 3) / totalRatings) * 100) / 100
      : 0;

  const salesOrders = getStoreSalesOrdersForPeriod(storeId, filter, customDate);
  const { brandSalesSummary, brandSalesReport } = aggregateBrandSalesServer(salesOrders);

  return {
    filter,
    customDate,
    consumerActivity: {
      totalAppSessions: sessionsRow.cnt,
      totalSearches: searchesRow.cnt,
      totalProductViews: viewsRow.cnt,
      totalComparisons: comparisonsRow.cnt,
      mostComparedProducts,
      zeroResultSearches,
    },
    satisfaction: {
      totalRatings,
      star1Count,
      star2Count,
      star3Count,
      star1Pct: pct(star1Count),
      star2Pct: pct(star2Count),
      star3Pct: pct(star3Count),
      averageRating,
    },
    productReport,
    brandSalesSummary,
    brandSalesReport,
  };
}

function aggregateBrandSalesServer(orders: SalesOrderRecord[]): {
  brandSalesSummary: BrandSalesSummary;
  brandSalesReport: BrandSalesRow[];
} {
  let totalUnitsSold = 0;
  let totalRevenue = 0;
  let totalPriorityOrders = 0;

  const brandMap = new Map<
    string,
    {
      brand: string;
      unitsSold: number;
      totalRevenue: number;
      receipts: Set<string>;
      products: Map<
        string,
        {
          productId: number;
          productName: string;
          categorySlug: string;
          unitsSold: number;
          totalRevenue: number;
        }
      >;
    }
  >();

  for (const order of orders) {
    if (order.isPriorityOrder) {
      totalPriorityOrders += 1;
    }
    for (const item of order.items) {
      const brandLabel = (item.brand || '').trim() || 'Tanpa Merek';
      const brandKey = brandLabel.toLowerCase();
      const qty = Math.max(0, Number(item.quantity) || 0);
      const lineRev = Math.max(0, Number(item.lineTotal) || qty * (Number(item.unitPrice) || 0));

      totalUnitsSold += qty;
      totalRevenue += lineRev;

      let bEntry = brandMap.get(brandKey);
      if (!bEntry) {
        bEntry = {
          brand: brandLabel,
          unitsSold: 0,
          totalRevenue: 0,
          receipts: new Set<string>(),
          products: new Map(),
        };
        brandMap.set(brandKey, bEntry);
      }

      bEntry.unitsSold += qty;
      bEntry.totalRevenue += lineRev;
      bEntry.receipts.add(order.receiptNumber);

      const pKey = `${item.productId || 0}:${(item.productName || '').trim().toLowerCase()}`;
      let pEntry = bEntry.products.get(pKey);
      if (!pEntry) {
        pEntry = {
          productId: Number(item.productId) || 0,
          productName: item.productName || 'Produk',
          categorySlug: String(item.categorySlug || ''),
          unitsSold: 0,
          totalRevenue: 0,
        };
        bEntry.products.set(pKey, pEntry);
      }
      pEntry.unitsSold += qty;
      pEntry.totalRevenue += lineRev;
    }
  }

  const brandSalesReport: BrandSalesRow[] = Array.from(brandMap.values())
    .map((entry) => ({
      brand: entry.brand,
      unitsSold: entry.unitsSold,
      transactionCount: entry.receipts.size,
      totalRevenue: entry.totalRevenue,
      sharePct: totalUnitsSold > 0 ? Math.round((entry.unitsSold / totalUnitsSold) * 1000) / 10 : 0,
      products: Array.from(entry.products.values()).sort(
        (a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue
      ),
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue);

  const topBrand = brandSalesReport[0];
  return {
    brandSalesSummary: {
      totalTransactions: orders.length,
      totalUnitsSold,
      totalRevenue,
      totalPriorityOrders,
      topBrandName: topBrand ? topBrand.brand : '-',
      topBrandUnits: topBrand ? topBrand.unitsSold : 0,
    },
    brandSalesReport,
  };
}

interface RawSalesOrderRow {
  id: number;
  store_id: number;
  receipt_number: string;
  session_id: string;
  customer_name: string;
  whatsapp_number: string;
  note: string;
  subtotal_amount: number;
  priority_fee: number;
  total_amount: number;
  is_priority_order: number;
  status: string;
  printed_at: string | null;
  printer_name: string;
  payment_method?: string;
  payment_status?: string;
  payment_channel?: string;
  payment_reference?: string;
  payment_target_summary?: string;
  qris_payload?: string;
  payment_verified_source?: string;
  payment_commit_hash?: string;
  payment_verification_proof?: string;
  paid_at?: string | null;
  payment_updated_at?: string | null;
  payment_expires_at?: string | null;
  created_at: string;
}

const SALES_ORDER_SELECT_COLS = `id, store_id, receipt_number, session_id, customer_name, whatsapp_number, note,
  subtotal_amount, priority_fee, total_amount, is_priority_order, status, printed_at,
  printer_name, payment_method, payment_status, payment_channel, payment_reference,
  payment_target_summary, qris_payload, payment_verified_source, payment_commit_hash,
  payment_verification_proof, paid_at, payment_updated_at, payment_expires_at, created_at`;

function normalizePaymentMethod(raw: unknown): PaymentMethodId {
  if (raw === 'bank_transfer' || raw === 'ewallet_qris') return raw;
  return 'cash';
}

function normalizePaymentStatus(raw: unknown, method: PaymentMethodId): OrderPaymentStatus {
  if (
    raw === 'waiting_cash' ||
    raw === 'pending_online' ||
    raw === 'paid' ||
    raw === 'failed' ||
    raw === 'expired'
  ) {
    return raw;
  }
  return method === 'cash' ? 'waiting_cash' : 'pending_online';
}

function hydrateSalesOrders(orderRows: RawSalesOrderRow[]): SalesOrderRecord[] {
  if (orderRows.length === 0) return [];

  const itemStmt = db.prepare(
    `SELECT product_id, product_name, brand, variant, category_slug, quantity, unit_price, line_total
     FROM sales_order_items
     WHERE order_id = ?
     ORDER BY id ASC`
  );

  return orderRows.map((row) => {
    const items = (
      itemStmt.all(row.id) as Array<{
        product_id: number;
        product_name: string;
        brand: string;
        variant: string;
        category_slug: string;
        quantity: number;
        unit_price: number;
        line_total: number;
      }>
    ).map((it) => ({
      productId: it.product_id,
      productName: it.product_name,
      brand: it.brand,
      variant: it.variant || '',
      categorySlug: it.category_slug,
      quantity: it.quantity,
      unitPrice: it.unit_price,
      lineTotal: it.line_total,
    }));

    const isoCreated = row.created_at.includes('T')
      ? row.created_at
      : row.created_at.replace(' ', 'T');

    const paymentMethod = normalizePaymentMethod(row.payment_method);
    const paymentStatus = normalizePaymentStatus(row.payment_status, paymentMethod);

    return {
      id: row.id,
      storeId: row.store_id,
      store_id: row.store_id,
      receiptNumber: row.receipt_number,
      sessionId: row.session_id,
      customerName: row.customer_name,
      whatsappNumber: row.whatsapp_number,
      note: row.note || '',
      subtotalAmount: row.subtotal_amount,
      priorityFee: row.priority_fee,
      totalAmount: row.total_amount,
      isPriorityOrder: Boolean(row.is_priority_order),
      status: row.status === 'printed' ? 'printed' : 'incoming',
      printedAt: row.printed_at || null,
      printerName: row.printer_name || '',
      paymentMethod,
      paymentStatus,
      paymentChannel: row.payment_channel || '',
      paymentReference: row.payment_reference || '',
      paymentTargetSummary: row.payment_target_summary || '',
      qrisPayload: row.qris_payload || '',
      paymentVerifiedSource: row.payment_verified_source || '',
      paymentCommitHash: row.payment_commit_hash || '',
      paymentVerificationProof: row.payment_verification_proof || '',
      paidAt: row.paid_at || null,
      paymentUpdatedAt: row.payment_updated_at || null,
      paymentExpiresAt: row.payment_expires_at || null,
      items,
      createdAt: isoCreated,
    };
  });
}

export function recordStoreSale(input: {
  storeId: number;
  receiptNumber: string;
  sessionId?: string;
  customerName?: string;
  whatsappNumber?: string;
  note?: string;
  subtotalAmount: number;
  priorityFee: number;
  totalAmount: number;
  isPriorityOrder: boolean;
  status?: OrderStatus;
  printedAt?: string | null;
  printerName?: string;
  paymentMethod?: PaymentMethodId;
  paymentStatus?: OrderPaymentStatus;
  paymentChannel?: string;
  paymentReference?: string;
  paymentTargetSummary?: string;
  qrisPayload?: string;
  paymentVerifiedSource?: string;
  paymentCommitHash?: string;
  paymentVerificationProof?: string;
  paidAt?: string | null;
  paymentUpdatedAt?: string | null;
  paymentExpiresAt?: string | null;
  createdAt?: string;
  items: SalesOrderItemRecord[];
}): { saved: boolean; duplicate: boolean; order: SalesOrderRecord | null } {
  const receiptNumber = input.receiptNumber.trim();
  if (!receiptNumber || !Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Data transaksi dan item belanja wajib lengkap.');
  }

  const existing = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders WHERE store_id = ? AND receipt_number = ?`
    )
    .get(input.storeId, receiptNumber) as RawSalesOrderRow | undefined;
  if (existing) {
    return { saved: true, duplicate: true, order: hydrateSalesOrders([existing])[0] || null };
  }

  const normalizedCreatedAt = (() => {
    if (typeof input.createdAt === 'string' && input.createdAt.trim()) {
      const parsed = Date.parse(input.createdAt);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toISOString();
      }
    }
    return new Date().toISOString();
  })();

  const status: OrderStatus = input.status === 'printed' ? 'printed' : 'incoming';
  const printedAt =
    status === 'printed'
      ? typeof input.printedAt === 'string' && input.printedAt.trim()
        ? new Date(input.printedAt).toISOString()
        : new Date().toISOString()
      : null;
  const printerName = status === 'printed' ? String(input.printerName || '').trim().slice(0, 120) : '';

  const paymentMethod = normalizePaymentMethod(input.paymentMethod);
  let paymentStatus = normalizePaymentStatus(input.paymentStatus, paymentMethod);
  // Check if an already-paid intent exists in SQLite for this receipt
  const existingIntent =
    paymentMethod !== 'cash'
      ? (db
          .prepare(
            `SELECT payment_status, payment_channel, payment_reference, payment_target_summary,
                    qris_payload, payment_commit_hash, verified_source, paid_at, expires_at, updated_at
             FROM payment_intents WHERE store_id = ? AND receipt_number = ?`
          )
          .get(input.storeId, receiptNumber) as any)
      : undefined;

  if (existingIntent?.payment_status === 'paid') {
    paymentStatus = 'paid';
  } else if (paymentMethod !== 'cash' && paymentStatus === 'paid') {
    // Prevent unverified client create payloads from forcing online payment as paid
    paymentStatus = 'pending_online';
  }

  const paymentChannel = String(
    existingIntent?.payment_channel || input.paymentChannel || (paymentMethod === 'cash' ? 'Tunai Kasir' : '')
  )
    .trim()
    .slice(0, 80);
  const paymentReference = String(existingIntent?.payment_reference || input.paymentReference || '')
    .trim()
    .slice(0, 80);
  const paymentTargetSummary = String(
    existingIntent?.payment_target_summary || input.paymentTargetSummary || ''
  )
    .trim()
    .slice(0, 240);
  const qrisPayload = String(existingIntent?.qris_payload || input.qrisPayload || '')
    .trim()
    .slice(0, 1024);
  const paymentCommitHash = String(existingIntent?.payment_commit_hash || input.paymentCommitHash || '')
    .trim()
    .slice(0, 128);
  const paymentVerifiedSource = String(
    existingIntent?.verified_source || input.paymentVerifiedSource || ''
  )
    .trim()
    .slice(0, 80);
  const paymentVerificationProof = String(input.paymentVerificationProof || '')
    .trim()
    .slice(0, 128);
  const paidAt =
    existingIntent?.paid_at ||
    (paymentStatus === 'paid' && input.paidAt ? String(input.paidAt).slice(0, 64) : null);
  const paymentUpdatedAt =
    existingIntent?.updated_at ||
    (typeof input.paymentUpdatedAt === 'string' ? input.paymentUpdatedAt.slice(0, 64) : normalizedCreatedAt);
  const paymentExpiresAt =
    existingIntent?.expires_at ||
    (typeof input.paymentExpiresAt === 'string' && input.paymentExpiresAt.trim()
      ? input.paymentExpiresAt.trim().slice(0, 64)
      : null);

  let createdOrderId = 0;
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO sales_orders (
           store_id, receipt_number, session_id, customer_name, whatsapp_number, note,
           subtotal_amount, priority_fee, total_amount, is_priority_order,
           status, printed_at, printer_name,
           payment_method, payment_status, payment_channel, payment_reference,
           payment_target_summary, qris_payload, payment_verified_source,
           payment_commit_hash, payment_verification_proof, paid_at, payment_updated_at,
           payment_expires_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.storeId,
        receiptNumber,
        (input.sessionId || '').trim(),
        (input.customerName || '').trim(),
        (input.whatsappNumber || '').trim(),
        (input.note || '').trim().slice(0, 300),
        Math.max(0, Math.round(Number(input.subtotalAmount) || 0)),
        Math.max(0, Math.round(Number(input.priorityFee) || 0)),
        Math.max(0, Math.round(Number(input.totalAmount) || 0)),
        input.isPriorityOrder ? 1 : 0,
        status,
        printedAt,
        printerName,
        paymentMethod,
        paymentStatus,
        paymentChannel,
        paymentReference,
        paymentTargetSummary,
        qrisPayload,
        paymentVerifiedSource,
        paymentCommitHash,
        paymentVerificationProof,
        paidAt,
        paymentUpdatedAt,
        paymentExpiresAt,
        normalizedCreatedAt
      );

    createdOrderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO sales_order_items (
         order_id, store_id, product_id, product_name, brand, variant, category_slug,
         quantity, unit_price, line_total, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let totalUnits = 0;
    for (const item of input.items) {
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
      const unitPrice = Math.max(0, Math.round(Number(item.unitPrice) || 0));
      const lineTotal = Math.max(0, Math.round(Number(item.lineTotal) || qty * unitPrice));
      totalUnits += qty;
      insertItem.run(
        createdOrderId,
        input.storeId,
        Number(item.productId) || 0,
        (item.productName || 'Produk').trim(),
        (item.brand || 'Tanpa Merek').trim() || 'Tanpa Merek',
        String(item.variant || '').trim().slice(0, 120),
        String(item.categorySlug || '').trim(),
        qty,
        unitPrice,
        lineTotal,
        normalizedCreatedAt
      );
    }

    if (input.sessionId) {
      logActivity(input.storeId, input.sessionId, 'checkout_sale', null, {
        receiptNumber,
        totalAmount: input.totalAmount,
        totalUnits,
        paymentMethod,
      });
    }
  });

  tx();
  const inserted = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders WHERE id = ? AND store_id = ?`
    )
    .get(createdOrderId, input.storeId) as RawSalesOrderRow | undefined;

  return {
    saved: true,
    duplicate: false,
    order: inserted ? hydrateSalesOrders([inserted])[0] || null : null,
  };
}

export function getStoreSalesOrdersForPeriod(
  storeId: number,
  filter: ReportDateFilter,
  customDate = ''
): SalesOrderRecord[] {
  const { clause, params } = getDateFilterSql(filter, customDate);
  const orderRows = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders
       WHERE store_id = ? AND ${clause}
       ORDER BY created_at DESC, id DESC`
    )
    .all(storeId, ...params) as RawSalesOrderRow[];

  return hydrateSalesOrders(orderRows);
}

export function listStoreOrdersByStatus(
  storeId: number,
  options: {
    status?: OrderStatus | 'all';
    period?: OrderHistoryPeriod | 'all';
    startIso?: string;
    endIso?: string;
  } = {}
): SalesOrderRecord[] {
  const statusFilter = options.status;
  const rows = (
    statusFilter === 'incoming' || statusFilter === 'printed'
      ? db
          .prepare(
            `SELECT ${SALES_ORDER_SELECT_COLS}
             FROM sales_orders
             WHERE store_id = ? AND status = ?
             ORDER BY COALESCE(printed_at, created_at) DESC, id DESC`
          )
          .all(storeId, statusFilter)
      : db
          .prepare(
            `SELECT ${SALES_ORDER_SELECT_COLS}
             FROM sales_orders
             WHERE store_id = ?
             ORDER BY COALESCE(printed_at, created_at) DESC, id DESC`
          )
          .all(storeId)
  ) as RawSalesOrderRow[];

  const hydrated = hydrateSalesOrders(rows);
  const period = options.period;
  if (!period || period === 'all') {
    return hydrated;
  }

  let startMs: number;
  let endMs: number;
  const parsedStart = options.startIso ? Date.parse(options.startIso) : Number.NaN;
  const parsedEnd = options.endIso ? Date.parse(options.endIso) : Number.NaN;

  if (!Number.isNaN(parsedStart) && !Number.isNaN(parsedEnd)) {
    startMs = parsedStart;
    endMs = parsedEnd;
  } else {
    const now = new Date();
    const endDate = new Date(now.getTime());
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(now.getTime());
    if (period === 'weekly') {
      startDate.setDate(startDate.getDate() - 6);
    } else if (period === 'monthly') {
      startDate.setDate(1);
    }
    startDate.setHours(0, 0, 0, 0);
    startMs = startDate.getTime();
    endMs = endDate.getTime();
  }

  return hydrated.filter((order) => {
    const refTimestamp = order.printedAt || order.createdAt;
    const ms = Date.parse(refTimestamp);
    if (Number.isNaN(ms)) return false;
    return ms >= startMs && ms <= endMs;
  });
}

export function markStoreOrderPrinted(
  storeId: number,
  receiptNumber: string,
  printerName: string,
  printedAt?: string
): SalesOrderRecord | null {
  const cleanReceipt = receiptNumber.trim();
  if (!cleanReceipt) return null;

  const existing = db
    .prepare(
      `SELECT id, status, printed_at, printer_name, payment_method, payment_status, paid_at
       FROM sales_orders
       WHERE store_id = ? AND receipt_number = ?`
    )
    .get(storeId, cleanReceipt) as
    | {
        id: number;
        status: string;
        printed_at: string | null;
        printer_name: string;
        payment_method?: string;
        payment_status?: string;
        paid_at?: string | null;
      }
    | undefined;

  if (!existing) return null;

  const paymentMethod = normalizePaymentMethod(existing.payment_method);
  const paymentStatus = normalizePaymentStatus(existing.payment_status, paymentMethod);
  if (paymentMethod !== 'cash' && paymentStatus !== 'paid') {
    throw new Error('Pembayaran online untuk order ini belum terverifikasi LUNAS.');
  }

  const cleanPrinter = (printerName || '').trim().slice(0, 120) || 'Struk Digital / Browser Print';
  const resolvedPrintedAt = (() => {
    if (existing.status === 'printed' && existing.printed_at) {
      return existing.printed_at;
    }
    if (printedAt && !Number.isNaN(Date.parse(printedAt))) {
      return new Date(printedAt).toISOString();
    }
    return new Date().toISOString();
  })();

  if (paymentMethod === 'cash') {
    db.prepare(
      `UPDATE sales_orders
       SET status = 'printed',
           printed_at = ?,
           printer_name = ?,
           payment_status = 'paid',
           paid_at = COALESCE(paid_at, ?),
           payment_verified_source = CASE WHEN payment_verified_source = '' THEN 'cashier_cash' ELSE payment_verified_source END,
           payment_updated_at = ?
       WHERE id = ? AND store_id = ?`
    ).run(resolvedPrintedAt, cleanPrinter, resolvedPrintedAt, resolvedPrintedAt, existing.id, storeId);
  } else {
    db.prepare(
      `UPDATE sales_orders
       SET status = 'printed',
           printed_at = ?,
           printer_name = ?
       WHERE id = ? AND store_id = ?`
    ).run(resolvedPrintedAt, cleanPrinter, existing.id, storeId);
  }

  const updated = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders
       WHERE id = ? AND store_id = ?`
    )
    .get(existing.id, storeId) as RawSalesOrderRow | undefined;

  return updated ? hydrateSalesOrders([updated])[0] || null : null;
}

// --- DEVELOPER LAST ACTIVITY STATE & DEVICE SYNC HELPERS ---

const VALID_DEV_TABS = new Set(['pelanggan', 'berlangganan', 'berhenti', 'iklan', 'hapus']);

export interface DeveloperStateRecord {
  lastTab: 'pelanggan' | 'berlangganan' | 'berhenti' | 'iklan' | 'hapus';
  lastActivityText: string;
  lastUpdatedAt: string;
}

export function getDeveloperState(): DeveloperStateRecord {
  const row = db
    .prepare(`SELECT last_tab, last_activity_text, last_updated_at FROM developer_state WHERE id = 1`)
    .get() as { last_tab?: string; last_activity_text?: string; last_updated_at?: string } | undefined;

  const rawTab = String(row?.last_tab || 'pelanggan');
  const lastTab = VALID_DEV_TABS.has(rawTab)
    ? (rawTab as DeveloperStateRecord['lastTab'])
    : 'pelanggan';

  return {
    lastTab,
    lastActivityText: row?.last_activity_text || '',
    lastUpdatedAt: row?.last_updated_at || new Date().toISOString(),
  };
}

export function updateDeveloperState(input: {
  lastTab?: string;
  lastActivityText?: string;
  lastUpdatedAt?: string;
}): DeveloperStateRecord {
  const current = getDeveloperState();
  const nextTab =
    input.lastTab && VALID_DEV_TABS.has(input.lastTab)
      ? (input.lastTab as DeveloperStateRecord['lastTab'])
      : current.lastTab;
  const nextActivity =
    typeof input.lastActivityText === 'string'
      ? input.lastActivityText.trim().slice(0, 400)
      : current.lastActivityText;
  const nextUpdated =
    typeof input.lastUpdatedAt === 'string' && input.lastUpdatedAt.trim()
      ? input.lastUpdatedAt.trim()
      : new Date().toISOString();

  db.prepare(
    `UPDATE developer_state
     SET last_tab = ?, last_activity_text = ?, last_updated_at = ?
     WHERE id = 1`
  ).run(nextTab, nextActivity, nextUpdated);

  return getDeveloperState();
}

export interface DeveloperStoreBackupRow {
  id: number;
  store_code: string;
  user_id: string;
  owner_user_id?: string;
  name: string;
  staff_password_hash: string;
  owner_password_hash?: string;
  is_active: number;
  is_registered: number;
  subscription_plan: string | null;
  subscription_price: number;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  ad_mode: string;
  ad_plan: string | null;
  ad_price: number;
  ad_start_at: string | null;
  ad_end_at: string | null;
  created_at: string;
  updated_at: string;
}

export function exportDeveloperStoreBackupRows(): DeveloperStoreBackupRow[] {
  return db
    .prepare(
      `SELECT id, store_code, user_id, owner_user_id, name, staff_password_hash, owner_password_hash,
              is_active, is_registered,
              subscription_plan, subscription_price, subscription_start_at, subscription_end_at,
              ad_mode, ad_plan, ad_price, ad_start_at, ad_end_at, created_at, updated_at
       FROM stores
       WHERE is_registered = 1 AND is_trial = 0
       ORDER BY id ASC`
    )
    .all() as DeveloperStoreBackupRow[];
}

export function restoreDeveloperStoreRows(rows: DeveloperStoreBackupRow[]): number {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  let restoredCount = 0;

  const upsertStmt = db.prepare(`
    INSERT INTO stores (
      store_code, user_id, owner_user_id, name, staff_password_hash, owner_password_hash, is_active, is_registered,
      subscription_plan, subscription_price, subscription_start_at, subscription_end_at,
      ad_mode, ad_plan, ad_price, ad_start_at, ad_end_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      owner_user_id = excluded.owner_user_id,
      name = excluded.name,
      staff_password_hash = excluded.staff_password_hash,
      owner_password_hash = excluded.owner_password_hash,
      is_active = excluded.is_active,
      is_registered = excluded.is_registered,
      subscription_plan = excluded.subscription_plan,
      subscription_price = excluded.subscription_price,
      subscription_start_at = excluded.subscription_start_at,
      subscription_end_at = excluded.subscription_end_at,
      ad_mode = excluded.ad_mode,
      ad_plan = excluded.ad_plan,
      ad_price = excluded.ad_price,
      ad_start_at = excluded.ad_start_at,
      ad_end_at = excluded.ad_end_at,
      updated_at = excluded.updated_at
  `);

  const runRestore = db.transaction(() => {
    for (const r of rows) {
      if (!r || typeof r.user_id !== 'string' || !r.user_id.trim() || typeof r.name !== 'string') {
        continue;
      }
      if (typeof r.staff_password_hash !== 'string' || !r.staff_password_hash.includes(':')) {
        continue;
      }
      upsertStmt.run(
        String(r.store_code || `S-${crypto.randomUUID().slice(0, 8)}`),
        r.user_id.trim(),
        typeof r.owner_user_id === 'string' ? r.owner_user_id.trim() : '',
        r.name.trim(),
        r.staff_password_hash,
        typeof r.owner_password_hash === 'string' ? r.owner_password_hash : '',
        r.is_active ? 1 : 0,
        1,
        r.subscription_plan || null,
        Number(r.subscription_price) || 0,
        r.subscription_start_at || null,
        r.subscription_end_at || null,
        String(r.ad_mode || 'none'),
        r.ad_plan || null,
        Number(r.ad_price) || 0,
        r.ad_start_at || null,
        r.ad_end_at || null,
        r.created_at || new Date().toISOString(),
        r.updated_at || new Date().toISOString()
      );
      restoredCount += 1;
    }
  });

  runRestore();
  return restoredCount;
}

/**
 * Restores a single store row from Developer's device backup ONLY when that user_id
 * does not exist in SQLite yet (e.g. after server container restart) AND the plaintext
 * password matches the stored scrypt hash in the backup row.
 */
export function restoreSingleStoreBackupIfAbsent(
  row: DeveloperStoreBackupRow,
  plainPassword: string,
  roleHint?: 'staff' | 'owner'
): { ok: boolean; role?: 'staff' | 'owner'; store?: StorePublicInfo; error?: string } {
  if (
    !row ||
    typeof row.user_id !== 'string' ||
    !row.user_id.trim() ||
    typeof row.name !== 'string' ||
    !row.name.trim() ||
    typeof row.staff_password_hash !== 'string' ||
    !row.staff_password_hash.includes(':')
  ) {
    return { ok: false, error: 'Data cadangan toko tidak lengkap.' };
  }

  const normalizedUser = row.user_id.trim().toLowerCase();
  const existing = db
    .prepare(`SELECT * FROM stores WHERE LOWER(TRIM(user_id)) = ?`)
    .get(normalizedUser) as any;

  if (existing) {
    if (roleHint === 'owner' && row.owner_user_id) {
      const own = verifyStoreOwnerLogin(row.owner_user_id, plainPassword);
      return { ...own, role: own.ok ? 'owner' : undefined };
    }
    const staff = verifyStoreStaffLogin(row.user_id, plainPassword);
    return { ...staff, role: staff.ok ? 'staff' : undefined };
  }

  const matchesStaff = verifyPasswordHash(plainPassword, row.staff_password_hash);
  const matchesOwner =
    typeof row.owner_password_hash === 'string' &&
    row.owner_password_hash.includes(':') &&
    verifyPasswordHash(plainPassword, row.owner_password_hash);

  if (!matchesStaff && !matchesOwner) {
    return { ok: false, error: 'Password toko salah.' };
  }

  restoreDeveloperStoreRows([row]);

  if ((roleHint === 'owner' || (!matchesStaff && matchesOwner)) && row.owner_user_id) {
    const own = verifyStoreOwnerLogin(row.owner_user_id, plainPassword);
    return { ...own, role: own.ok ? 'owner' : undefined };
  }

  const staff = verifyStoreStaffLogin(row.user_id, plainPassword);
  return { ...staff, role: staff.ok ? 'staff' : undefined };
}

/**
 * Restores a previously authenticated store kiosk device record ONLY when that user_id
 * does not exist in SQLite yet (e.g. server reset before developer sync) and the
 * device's stored storeInfo had a valid active subscription.
 */
export function reprovisionStoreFromDeviceIfAbsent(
  storeInfo: StorePublicInfo,
  plainPassword: string,
  roleHint: 'staff' | 'owner' = 'staff'
): { ok: boolean; role?: 'staff' | 'owner'; store?: StorePublicInfo; error?: string } {
  if (
    !storeInfo ||
    typeof storeInfo.userId !== 'string' ||
    !storeInfo.userId.trim() ||
    typeof storeInfo.name !== 'string' ||
    !storeInfo.name.trim() ||
    !storeInfo.isRegistered ||
    !storeInfo.isSubscriptionValid ||
    !plainPassword
  ) {
    return { ok: false, error: 'Data toko perangkat tidak valid untuk pemulihan otomatis.' };
  }

  const passwordHash = hashPassword(plainPassword);
  const normalizedUser = storeInfo.userId.trim().toLowerCase();
  const existing = db
    .prepare(`SELECT * FROM stores WHERE LOWER(TRIM(user_id)) = ?`)
    .get(normalizedUser) as any;
  if (existing) {
    if (roleHint === 'owner' && storeInfo.ownerUserId) {
      if (!existing.owner_password_hash || !String(existing.owner_password_hash).includes(':')) {
        db.prepare(
          `UPDATE stores SET owner_user_id = ?, owner_password_hash = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
        ).run(storeInfo.ownerUserId.trim(), passwordHash, existing.id);
      }
      const own = verifyStoreOwnerLogin(storeInfo.ownerUserId, plainPassword);
      return { ...own, role: own.ok ? 'owner' : undefined };
    }
    if (!existing.staff_password_hash || !String(existing.staff_password_hash).includes(':')) {
      db.prepare(
        `UPDATE stores SET staff_password_hash = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
      ).run(passwordHash, existing.id);
    }
    const staff = verifyStoreStaffLogin(storeInfo.userId, plainPassword);
    return { ...staff, role: staff.ok ? 'staff' : undefined };
  }

  const planId: SubscriptionPlanId =
    storeInfo.subscriptionPlan === '3_months' ||
    storeInfo.subscriptionPlan === '6_months' ||
    storeInfo.subscriptionPlan === '12_months'
      ? storeInfo.subscriptionPlan
      : '3_months';
  const plan = PLAN_CATALOG[planId];
  const fallbackDates = addMonthsSqlDatetime(plan.months);
  const endTs = storeInfo.subscriptionEndAt ? Date.parse(storeInfo.subscriptionEndAt) : NaN;
  if (Number.isNaN(endTs) || endTs <= Date.now()) {
    return { ok: false, error: 'Masa paket berlangganan toko telah habis.' };
  }

  const requestedId = Number(storeInfo.store_id ?? storeInfo.id);
  const canUseExplicitId =
    Number.isInteger(requestedId) &&
    requestedId > 0 &&
    !db.prepare(`SELECT id FROM stores WHERE id = ?`).get(requestedId);

  const staffHash = roleHint === 'staff' ? passwordHash : '';
  const ownerHash = roleHint === 'owner' ? passwordHash : '';
  const ownerUserId = (storeInfo.ownerUserId || '').trim();

  if (canUseExplicitId) {
    db.prepare(
      `INSERT INTO stores (
        id, store_code, user_id, name, staff_password_hash, owner_user_id, owner_password_hash,
        is_active, is_registered, subscription_plan, subscription_price, subscription_start_at,
        subscription_end_at, ad_mode, ad_plan, ad_end_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      requestedId,
      `S-${crypto.randomUUID().slice(0, 8)}`,
      storeInfo.userId.trim(),
      storeInfo.name.trim(),
      staffHash,
      ownerUserId,
      ownerHash,
      planId,
      plan.price,
      fallbackDates.start,
      new Date(endTs).toISOString(),
      storeInfo.adMode || 'none',
      storeInfo.adPlan || null,
      storeInfo.adEndAt || null
    );
  } else {
    db.prepare(
      `INSERT INTO stores (
        store_code, user_id, name, staff_password_hash, owner_user_id, owner_password_hash,
        is_active, is_registered, subscription_plan, subscription_price, subscription_start_at,
        subscription_end_at, ad_mode, ad_plan, ad_end_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `S-${crypto.randomUUID().slice(0, 8)}`,
      storeInfo.userId.trim(),
      storeInfo.name.trim(),
      staffHash,
      ownerUserId,
      ownerHash,
      planId,
      plan.price,
      fallbackDates.start,
      new Date(endTs).toISOString(),
      storeInfo.adMode || 'none',
      storeInfo.adPlan || null,
      storeInfo.adEndAt || null
    );
  }

  if (roleHint === 'owner' && ownerUserId) {
    const own = verifyStoreOwnerLogin(ownerUserId, plainPassword);
    return { ...own, role: own.ok ? 'owner' : undefined };
  }
  const staff = verifyStoreStaffLogin(storeInfo.userId, plainPassword);
  return { ...staff, role: staff.ok ? 'staff' : undefined };
}

export function getOrCreateSessionSecret(): string {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL
    );
  `);
  const existing = db
    .prepare(`SELECT setting_value FROM app_settings WHERE setting_key = 'session_secret'`)
    .get() as { setting_value: string } | undefined;
  if (existing?.setting_value && existing.setting_value.length >= 32) {
    return existing.setting_value;
  }
  const secret = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `INSERT OR REPLACE INTO app_settings (setting_key, setting_value) VALUES ('session_secret', ?)`
  ).run(secret);
  return secret;
}

// --- OWNER PAYMENT SETTINGS & SERVER-SIDE ONLINE PAYMENT VERIFICATION ---

export function defaultStorePaymentSettings(storeId: number): StorePaymentSettings {
  return {
    store_id: storeId,
    cashEnabled: true,
    bankTransferEnabled: false,
    ewalletQrisEnabled: false,
    bankName: '',
    bankAccountNumber: '',
    bankAccountHolder: '',
    ewalletProvider: '',
    ewalletAccountNumber: '',
    ewalletAccountName: '',
    qrisMerchantName: '',
    qrisPayload: '',
    qrisImageUrl: '',
    paymentInstructions: '',
    updatedAt: new Date(0).toISOString(),
  };
}

export function getStorePaymentSettings(storeId: number): StorePaymentSettings {
  const row = db
    .prepare(
      `SELECT store_id, cash_enabled, bank_transfer_enabled, ewallet_qris_enabled,
              bank_name, bank_account_number, bank_account_holder,
              ewallet_provider, ewallet_account_number, ewallet_account_name,
              qris_merchant_name, qris_payload, qris_image_url,
              payment_instructions, updated_at
       FROM store_payment_settings
       WHERE store_id = ?`
    )
    .get(storeId) as any;

  if (!row) {
    return defaultStorePaymentSettings(storeId);
  }

  return {
    store_id: Number(row.store_id) || storeId,
    cashEnabled: Boolean(row.cash_enabled),
    bankTransferEnabled: Boolean(row.bank_transfer_enabled),
    ewalletQrisEnabled: Boolean(row.ewallet_qris_enabled),
    bankName: String(row.bank_name || ''),
    bankAccountNumber: String(row.bank_account_number || ''),
    bankAccountHolder: String(row.bank_account_holder || ''),
    ewalletProvider: String(row.ewallet_provider || ''),
    ewalletAccountNumber: String(row.ewallet_account_number || ''),
    ewalletAccountName: String(row.ewallet_account_name || ''),
    qrisMerchantName: String(row.qris_merchant_name || ''),
    qrisPayload: String(row.qris_payload || ''),
    qrisImageUrl: String(row.qris_image_url || ''),
    paymentInstructions: String(row.payment_instructions || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function upsertStorePaymentSettings(
  storeId: number,
  input: Partial<StorePaymentSettings>
): StorePaymentSettings {
  const current = getStorePaymentSettings(storeId);
  const nowIso = new Date().toISOString();

  const next: StorePaymentSettings = {
    store_id: storeId,
    cashEnabled: typeof input.cashEnabled === 'boolean' ? input.cashEnabled : current.cashEnabled,
    bankTransferEnabled:
      typeof input.bankTransferEnabled === 'boolean'
        ? input.bankTransferEnabled
        : current.bankTransferEnabled,
    ewalletQrisEnabled:
      typeof input.ewalletQrisEnabled === 'boolean'
        ? input.ewalletQrisEnabled
        : current.ewalletQrisEnabled,
    bankName:
      typeof input.bankName === 'string' ? input.bankName.trim().slice(0, 80) : current.bankName,
    bankAccountNumber:
      typeof input.bankAccountNumber === 'string'
        ? input.bankAccountNumber.trim().slice(0, 64)
        : current.bankAccountNumber,
    bankAccountHolder:
      typeof input.bankAccountHolder === 'string'
        ? input.bankAccountHolder.trim().slice(0, 120)
        : current.bankAccountHolder,
    ewalletProvider:
      typeof input.ewalletProvider === 'string'
        ? input.ewalletProvider.trim().slice(0, 80)
        : current.ewalletProvider,
    ewalletAccountNumber:
      typeof input.ewalletAccountNumber === 'string'
        ? input.ewalletAccountNumber.trim().slice(0, 64)
        : current.ewalletAccountNumber,
    ewalletAccountName:
      typeof input.ewalletAccountName === 'string'
        ? input.ewalletAccountName.trim().slice(0, 120)
        : current.ewalletAccountName,
    qrisMerchantName:
      typeof input.qrisMerchantName === 'string'
        ? input.qrisMerchantName.trim().slice(0, 120)
        : current.qrisMerchantName,
    qrisPayload:
      typeof input.qrisPayload === 'string'
        ? input.qrisPayload.trim().slice(0, 1024)
        : current.qrisPayload,
    qrisImageUrl:
      typeof input.qrisImageUrl === 'string'
        ? input.qrisImageUrl.trim().slice(0, 300000)
        : current.qrisImageUrl,
    paymentInstructions:
      typeof input.paymentInstructions === 'string'
        ? input.paymentInstructions.trim().slice(0, 400)
        : current.paymentInstructions,
    updatedAt:
      typeof input.updatedAt === 'string' && input.updatedAt.trim()
        ? input.updatedAt.trim().slice(0, 64)
        : nowIso,
  };

  db.prepare(
    `INSERT INTO store_payment_settings (
       store_id, cash_enabled, bank_transfer_enabled, ewallet_qris_enabled,
       bank_name, bank_account_number, bank_account_holder,
       ewallet_provider, ewallet_account_number, ewallet_account_name,
       qris_merchant_name, qris_payload, qris_image_url,
       payment_instructions, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(store_id) DO UPDATE SET
       cash_enabled = excluded.cash_enabled,
       bank_transfer_enabled = excluded.bank_transfer_enabled,
       ewallet_qris_enabled = excluded.ewallet_qris_enabled,
       bank_name = excluded.bank_name,
       bank_account_number = excluded.bank_account_number,
       bank_account_holder = excluded.bank_account_holder,
       ewallet_provider = excluded.ewallet_provider,
       ewallet_account_number = excluded.ewallet_account_number,
       ewallet_account_name = excluded.ewallet_account_name,
       qris_merchant_name = excluded.qris_merchant_name,
       qris_payload = excluded.qris_payload,
       qris_image_url = excluded.qris_image_url,
       payment_instructions = excluded.payment_instructions,
       updated_at = excluded.updated_at`
  ).run(
    next.store_id,
    next.cashEnabled ? 1 : 0,
    next.bankTransferEnabled ? 1 : 0,
    next.ewalletQrisEnabled ? 1 : 0,
    next.bankName,
    next.bankAccountNumber,
    next.bankAccountHolder,
    next.ewalletProvider,
    next.ewalletAccountNumber,
    next.ewalletAccountName,
    next.qrisMerchantName,
    next.qrisPayload,
    next.qrisImageUrl,
    next.paymentInstructions,
    next.updatedAt
  );

  return next;
}

export interface PaymentIntentSecretRecord {
  storeId: number;
  receiptNumber: string;
  paymentMethod: Extract<PaymentMethodId, 'bank_transfer' | 'ewallet_qris'>;
  paymentStatus: OrderPaymentStatus;
  paymentChannel: string;
  paymentReference: string;
  paymentTargetSummary: string;
  qrisPayload: string;
  paymentCommitHash: string;
  paymentRevealToken: string;
  totalAmount: number;
  expiresAt: string;
  verifiedSource: string;
  paidAt: string | null;
  updatedAt: string;
}

function mapRawPaymentIntent(row: any): PaymentIntentSecretRecord {
  return {
    storeId: Number(row.store_id),
    receiptNumber: String(row.receipt_number),
    paymentMethod: row.payment_method === 'ewallet_qris' ? 'ewallet_qris' : 'bank_transfer',
    paymentStatus: normalizePaymentStatus(row.payment_status, row.payment_method),
    paymentChannel: String(row.payment_channel || ''),
    paymentReference: String(row.payment_reference || ''),
    paymentTargetSummary: String(row.payment_target_summary || ''),
    qrisPayload: String(row.qris_payload || ''),
    paymentCommitHash: String(row.payment_commit_hash || ''),
    paymentRevealToken: String(row.payment_reveal_token || ''),
    totalAmount: Number(row.total_amount) || 0,
    expiresAt: String(row.expires_at || ''),
    verifiedSource: String(row.verified_source || ''),
    paidAt: row.paid_at || null,
    updatedAt: String(row.updated_at || ''),
  };
}

export function createPaymentIntentRecord(input: {
  storeId: number;
  receiptNumber: string;
  paymentMethod: Extract<PaymentMethodId, 'bank_transfer' | 'ewallet_qris'>;
  paymentChannel: string;
  paymentReference: string;
  paymentTargetSummary: string;
  qrisPayload: string;
  totalAmount: number;
  expiresAt: string;
}): PaymentIntentSecretRecord {
  const existing = db
    .prepare(`SELECT * FROM payment_intents WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, input.receiptNumber) as any;
  if (existing) {
    return mapRawPaymentIntent(existing);
  }

  const revealToken = crypto.randomBytes(32).toString('hex');
  const commitHash = crypto.createHash('sha256').update(revealToken).digest('hex');
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO payment_intents (
       store_id, receipt_number, payment_method, payment_status,
       payment_channel, payment_reference, payment_target_summary, qris_payload,
       payment_commit_hash, payment_reveal_token, total_amount, expires_at,
       created_at, updated_at
     ) VALUES (?, ?, ?, 'pending_online', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.storeId,
    input.receiptNumber.trim(),
    input.paymentMethod,
    input.paymentChannel.trim().slice(0, 80),
    input.paymentReference.trim().slice(0, 80),
    input.paymentTargetSummary.trim().slice(0, 240),
    input.qrisPayload.trim().slice(0, 1024),
    commitHash,
    revealToken,
    Math.max(0, Math.round(Number(input.totalAmount) || 0)),
    input.expiresAt,
    nowIso,
    nowIso
  );

  const inserted = db
    .prepare(`SELECT * FROM payment_intents WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, input.receiptNumber) as any;
  return mapRawPaymentIntent(inserted);
}

export function getPaymentIntentSecret(
  storeId: number,
  receiptNumber: string
): PaymentIntentSecretRecord | null {
  const row = db
    .prepare(`SELECT * FROM payment_intents WHERE store_id = ? AND receipt_number = ?`)
    .get(storeId, receiptNumber.trim()) as any;
  return row ? mapRawPaymentIntent(row) : null;
}

export function getPaymentIntentByReference(
  paymentReference: string
): PaymentIntentSecretRecord | null {
  const cleanRef = paymentReference.trim();
  if (!cleanRef) return null;
  const row = db
    .prepare(
      `SELECT * FROM payment_intents WHERE payment_reference = ? OR receipt_number = ? ORDER BY id DESC LIMIT 1`
    )
    .get(cleanRef, cleanRef) as any;
  return row ? mapRawPaymentIntent(row) : null;
}

export function settleOnlinePaymentRecord(input: {
  storeId: number;
  receiptNumber: string;
  nextStatus: 'paid' | 'failed' | 'expired';
  verifiedSource: string;
}): {
  intent: PaymentIntentSecretRecord | null;
  order: SalesOrderRecord | null;
  alreadyPaid: boolean;
} {
  const cleanReceipt = input.receiptNumber.trim();
  const intentRow = db
    .prepare(`SELECT * FROM payment_intents WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, cleanReceipt) as any;

  const nowIso = new Date().toISOString();
  const paidAt = input.nextStatus === 'paid' ? nowIso : null;
  const cleanSource = input.verifiedSource.trim().slice(0, 80) || 'payment_webhook';

  let alreadyPaid = false;
  if (intentRow) {
    if (intentRow.payment_status === 'paid') {
      alreadyPaid = true;
    } else {
      db.prepare(
        `UPDATE payment_intents
         SET payment_status = ?,
             verified_source = ?,
             paid_at = COALESCE(?, paid_at),
             updated_at = ?
         WHERE store_id = ? AND receipt_number = ?`
      ).run(input.nextStatus, cleanSource, paidAt, nowIso, input.storeId, cleanReceipt);
    }
  }

  const revealProof = intentRow ? String(intentRow.payment_reveal_token || '') : '';
  const orderRow = db
    .prepare(`SELECT id, payment_status FROM sales_orders WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, cleanReceipt) as { id: number; payment_status: string } | undefined;

  if (orderRow) {
    if (orderRow.payment_status === 'paid') {
      alreadyPaid = true;
    } else {
      db.prepare(
        `UPDATE sales_orders
         SET payment_status = ?,
             payment_verified_source = ?,
             payment_verification_proof = CASE WHEN ? != '' THEN ? ELSE payment_verification_proof END,
             paid_at = COALESCE(?, paid_at),
             payment_updated_at = ?
         WHERE id = ? AND store_id = ?`
      ).run(
        input.nextStatus,
        cleanSource,
        revealProof,
        revealProof,
        paidAt,
        nowIso,
        orderRow.id,
        input.storeId
      );
    }
  }

  const updatedIntent = db
    .prepare(`SELECT * FROM payment_intents WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, cleanReceipt) as any;
  const updatedOrderRow = db
    .prepare(`SELECT ${SALES_ORDER_SELECT_COLS} FROM sales_orders WHERE store_id = ? AND receipt_number = ?`)
    .get(input.storeId, cleanReceipt) as RawSalesOrderRow | undefined;

  return {
    intent: updatedIntent ? mapRawPaymentIntent(updatedIntent) : null,
    order: updatedOrderRow ? hydrateSalesOrders([updatedOrderRow])[0] || null : null,
    alreadyPaid,
  };
}


