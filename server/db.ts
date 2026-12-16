import crypto from 'crypto';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import {
  type AdBannerRecord,
  type AdVideoRecord,
  type BillingBranchBreakdown,
  type BillingGroupSummary,
  type BillingSettlementRecord,
  type BillingSettlementStatus,
  type BrandSalesRow,
  type BrandSalesSummary,
  type BusinessCategoryRecord,
  type CategorySlug,
  type ConsumerAccount,
  type DeveloperStateRecord,
  type DeveloperStoreBackupRow,
  type DevTab,
  type DiscountType,
  type ExcelProductRow,
  type HomeAdsPayload,
  type OrderHistoryPeriod,
  type OrderItemPrepStatus,
  type OrderPaymentStatus,
  type OrderStatus,
  type PaymentMethodId,
  type PriceTier,
  type ProductRecord,
  type ReportDateFilter,
  type SalesOrderItemRecord,
  type SalesOrderRecord,
  type ServiceFeeConfig,
  type StaffAccountRole,
  type StoreAdminRecord,
  type StoreCategoryRecord,
  type StorePaymentSettings,
  type StorePublicInfo,
  type StoreStaffAccount,
} from '../src/types.ts';
import {
  DEFAULT_BUSINESS_CATEGORY_NAMES,
  DEFAULT_DEVELOPER_FEE_SHARE,
  DEFAULT_SERVICE_FEE_TOTAL,
  DEFAULT_STORE_FEE_SHARE,
  SERVICE_FEE_MAX_LATE_DAYS,
  calculateBillingOverdueMetrics,
  normalizeServiceFeeConfig,
  normalizeStoreIdentity,
  resolveCategoryName,
  resolveOrderServiceFeeBreakdown,
  slugifyCategoryName,
  slugifyStoreCategoryName,
} from '../src/constants/categories.ts';
import {
  doesDeveloperAdMatchStore,
  interleaveAdsFairlyByBrand,
  normalizeAdBrandKey,
} from '../src/utils/adBrandUtils.ts';
import {
  buildAllocatedOrderNumber,
  formatStoreDisplayOrderNumber,
  getWibDateKey,
  parseDailyOrderKey,
  type AllocatedOrderNumber,
} from '../src/utils/orderNumber.ts';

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

function normalizeBindArg(val: unknown): SQLInputValue {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' || typeof val === 'bigint' || val instanceof Uint8Array) return val;
  return String(val);
}

class SqliteCompatDatabase {
  private raw: DatabaseSync;
  private txDepth = 0;

  constructor(filename: string) {
    this.raw = new DatabaseSync(filename);
  }

  pragma(statement: string): void {
    this.raw.exec(`PRAGMA ${statement};`);
  }

  exec(sql: string): void {
    this.raw.exec(sql);
  }

  prepare(sql: string) {
    const stmt = this.raw.prepare(sql);
    return {
      run: (...args: unknown[]) => stmt.run(...args.map(normalizeBindArg)),
      get: (...args: unknown[]) => stmt.get(...args.map(normalizeBindArg)) as any,
      all: (...args: unknown[]) => stmt.all(...args.map(normalizeBindArg)) as any[],
    };
  }

  transaction<T extends (...args: any[]) => any>(fn: T): T {
    return ((...args: any[]) => {
      const depth = this.txDepth;
      const savepoint = `sp_${depth}`;
      if (depth === 0) {
        this.raw.exec('BEGIN IMMEDIATE');
      } else {
        this.raw.exec(`SAVEPOINT ${savepoint}`);
      }
      this.txDepth = depth + 1;
      try {
        const result = fn(...args);
        if (depth === 0) {
          this.raw.exec('COMMIT');
        } else {
          this.raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
        }
        return result;
      } catch (err) {
        try {
          if (depth === 0) {
            this.raw.exec('ROLLBACK');
          } else {
            this.raw.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
            this.raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
          }
        } catch {
          // ignore rollback error
        }
        throw err;
      } finally {
        this.txDepth = depth;
      }
    }) as T;
  }
}

const DB_PATH = path.join(DATA_DIR, 'smart_baby.db');
const db = new SqliteCompatDatabase(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
db.pragma('synchronous = FULL');
db.pragma('foreign_keys = ON');

// Precomputed salted scrypt hash for initial developer access ('280308', overridden if DEVELOPER_PASSWORD env is set)
const INITIAL_DEV_PASSWORD_HASH =
  'e94e0e9720679e375f0eec6a7c79115d:2e818542d8d56da808c55bb78a1d97af5d9684392ed9567a94f2ed1c6e64fb8856cbf7c83c207841a0b5aec98f66fc5855dce78dc63060c5b1e4d40ac8abe117';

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

function parseCoordinate(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function parseTargetStoreIdsJson(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(parsed.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))
        );
      }
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Initialize or safely migrate the multi-store SQLite database for Duluin.
 */
export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_code TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL UNIQUE,
      owner_user_id TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      owner_name TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      business_category TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      parent_store_id INTEGER,
      is_branch INTEGER NOT NULL DEFAULT 0,
      branch_label TEXT NOT NULL DEFAULT '',
      name_normalized TEXT NOT NULL DEFAULT '',
      address_normalized TEXT NOT NULL DEFAULT '',
      staff_password_hash TEXT NOT NULL DEFAULT '',
      owner_password_hash TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_open INTEGER NOT NULL DEFAULT 1,
      is_registered INTEGER NOT NULL DEFAULT 1,
      is_trial INTEGER NOT NULL DEFAULT 0,
      ad_mode TEXT NOT NULL DEFAULT 'developer',
      custom_background TEXT NOT NULL DEFAULT '',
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

    CREATE TABLE IF NOT EXISTS consumers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      user_id TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS store_staff_accounts (
      id TEXT PRIMARY KEY,
      store_id INTEGER NOT NULL,
      parent_store_id INTEGER,
      user_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'staff',
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS billing_settlements (
      id TEXT PRIMARY KEY,
      root_store_id INTEGER NOT NULL UNIQUE,
      store_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'unpaid',
      settled_until_at TEXT NOT NULL DEFAULT '',
      last_order_count INTEGER NOT NULL DEFAULT 0,
      last_total_fee INTEGER NOT NULL DEFAULT 0,
      last_developer_share INTEGER NOT NULL DEFAULT 0,
      last_store_share INTEGER NOT NULL DEFAULT 0,
      owner_note TEXT NOT NULL DEFAULT '',
      confirmed_at TEXT,
      verified_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'consumer',
      store_id INTEGER,
      user_id TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      tracked_receipts_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS fcm_tokens (
      token_id TEXT PRIMARY KEY,
      fcm_token TEXT NOT NULL,
      user_id TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'consumer',
      outlet_id TEXT NOT NULL DEFAULT '',
      store_id INTEGER,
      phone TEXT NOT NULL DEFAULT '',
      tracked_receipts_json TEXT NOT NULL DEFAULT '[]',
      platform TEXT NOT NULL DEFAULT 'web',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);

  const storeColumns: Array<[string, string]> = [
    ['ad_mode', `TEXT NOT NULL DEFAULT 'developer'`],
    ['is_open', `INTEGER NOT NULL DEFAULT 1`],
    ['is_registered', `INTEGER NOT NULL DEFAULT 1`],
    ['custom_background', `TEXT NOT NULL DEFAULT ''`],
    ['owner_user_id', `TEXT NOT NULL DEFAULT ''`],
    ['owner_password_hash', `TEXT NOT NULL DEFAULT ''`],
    ['is_trial', `INTEGER NOT NULL DEFAULT 0`],
    ['owner_name', `TEXT NOT NULL DEFAULT ''`],
    ['address', `TEXT NOT NULL DEFAULT ''`],
    ['province', `TEXT NOT NULL DEFAULT ''`],
    ['city', `TEXT NOT NULL DEFAULT ''`],
    ['business_category', `TEXT NOT NULL DEFAULT ''`],
    ['latitude', `REAL`],
    ['longitude', `REAL`],
    ['parent_store_id', `INTEGER`],
    ['is_branch', `INTEGER NOT NULL DEFAULT 0`],
    ['branch_label', `TEXT NOT NULL DEFAULT ''`],
    ['name_normalized', `TEXT NOT NULL DEFAULT ''`],
    ['address_normalized', `TEXT NOT NULL DEFAULT ''`],
  ];
  for (const [col, def] of storeColumns) {
    if (!hasColumn('stores', col)) {
      db.exec(`ALTER TABLE stores ADD COLUMN ${col} ${def};`);
    }
  }
  if (!hasColumn('store_staff_accounts', 'role')) {
    db.exec(`ALTER TABLE store_staff_accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'staff';`);
  }

  db.exec(`DROP INDEX IF EXISTS idx_stores_owner_user_id;`);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_stores_owner_user_id
      ON stores(LOWER(TRIM(owner_user_id)))
      WHERE TRIM(owner_user_id) != '';
    CREATE INDEX IF NOT EXISTS idx_stores_parent ON stores(parent_store_id);
    CREATE INDEX IF NOT EXISTS idx_stores_norm_name ON stores(name_normalized);
    CREATE INDEX IF NOT EXISTS idx_stores_norm_addr ON stores(address_normalized);
    CREATE INDEX IF NOT EXISTS idx_consumers_uid ON consumers(LOWER(TRIM(user_id)));
    CREATE INDEX IF NOT EXISTS idx_staff_acc_store ON store_staff_accounts(store_id);
    CREATE INDEX IF NOT EXISTS idx_staff_acc_uid ON store_staff_accounts(LOWER(TRIM(user_id)));
    CREATE INDEX IF NOT EXISTS idx_push_role_store ON push_subscriptions(role, store_id);
    CREATE INDEX IF NOT EXISTS idx_push_phone ON push_subscriptions(phone);
    CREATE INDEX IF NOT EXISTS idx_push_uid ON push_subscriptions(LOWER(TRIM(user_id)));
    CREATE INDEX IF NOT EXISTS idx_fcm_role_outlet ON fcm_tokens(role, outlet_id);
    CREATE INDEX IF NOT EXISTS idx_fcm_token ON fcm_tokens(fcm_token);
    CREATE INDEX IF NOT EXISTS idx_fcm_phone ON fcm_tokens(phone);
  `);

  // Backfill normalized name & address for pre-existing rows
  const unnormalizedRows = db
    .prepare(`SELECT id, name, address FROM stores WHERE name_normalized = ''`)
    .all() as Array<{ id: number; name: string; address?: string }>;
  for (const row of unnormalizedRows) {
    db.prepare(`UPDATE stores SET name_normalized = ?, address_normalized = ? WHERE id = ?`).run(
      normalizeStoreIdentity(row.name),
      normalizeStoreIdentity(row.address || ''),
      row.id
    );
  }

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

  // Seed default service fee config if absent (Rp5.000 = Rp3.500 Developer + Rp1.500 Store, 30 days)
  const feeCfgRow = db
    .prepare(`SELECT setting_key FROM app_settings WHERE setting_key = 'service_fee_config'`)
    .get();
  if (!feeCfgRow) {
    db.prepare(`INSERT INTO app_settings (setting_key, setting_value) VALUES ('service_fee_config', ?)`).run(
      JSON.stringify({
        totalFee: DEFAULT_SERVICE_FEE_TOTAL,
        developerShare: DEFAULT_DEVELOPER_FEE_SHARE,
        storeShare: DEFAULT_STORE_FEE_SHARE,
        maxLateDays: SERVICE_FEE_MAX_LATE_DAYS,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  // Seed 6 default business categories if table is empty
  const catCountRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM business_categories`)
    .get() as { cnt: number };
  if ((catCountRow?.cnt || 0) === 0) {
    const insertCat = db.prepare(
      `INSERT OR IGNORE INTO business_categories (id, name, slug, is_default, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`
    );
    const nowIso = new Date().toISOString();
    for (const catName of DEFAULT_BUSINESS_CATEGORY_NAMES) {
      const slug = slugifyCategoryName(catName);
      insertCat.run(`cat_${slug}`, catName, slug, nowIso, nowIso);
    }
  }

  createMultiStoreTables();
  upgradeAdTablesForTargetingAndDynamicSlots();
  ensureInventoryAndOrderColumns();

  // Remove any legacy unregistered placeholder / trial rows
  db.prepare(`DELETE FROM stores WHERE is_trial = 1 OR (LOWER(TRIM(user_id)) = 'toko01' AND is_registered = 0)`).run();
}

function createMultiStoreTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_categories (
      store_id INTEGER NOT NULL,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (store_id, slug),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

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

    CREATE TABLE IF NOT EXISTS product_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      primary_photo_url TEXT NOT NULL DEFAULT '',
      front_packaging_url TEXT NOT NULL DEFAULT '',
      back_packaging_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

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

    CREATE TABLE IF NOT EXISTS customer_ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      session_id TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating IN (1, 2, 3, 4, 5)),
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(store_id, session_id),
      FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
    );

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

    CREATE TABLE IF NOT EXISTS ad_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL DEFAULT 'default',
      slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 200),
      title TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      duration_seconds REAL NOT NULL DEFAULT 0,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      brand_name TEXT NOT NULL DEFAULT '',
      target_category TEXT NOT NULL DEFAULT '',
      target_province TEXT NOT NULL DEFAULT '',
      target_city TEXT NOT NULL DEFAULT '',
      target_store_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS ad_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_type TEXT NOT NULL CHECK(owner_type IN ('developer')),
      store_id INTEGER,
      brand_key TEXT NOT NULL DEFAULT 'default',
      slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 200),
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      brand_name TEXT NOT NULL DEFAULT '',
      target_category TEXT NOT NULL DEFAULT '',
      target_province TEXT NOT NULL DEFAULT '',
      target_city TEXT NOT NULL DEFAULT '',
      target_store_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_store_cat ON products(store_id, category_slug);
    CREATE INDEX IF NOT EXISTS idx_history_store_created ON search_comparison_history(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ratings_store_created ON customer_ratings(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_logs_store_created ON activity_logs(store_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_logs_action ON activity_logs(action_type);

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
      service_fee INTEGER NOT NULL DEFAULT 5000,
      developer_fee_share INTEGER NOT NULL DEFAULT 3500,
      store_fee_share INTEGER NOT NULL DEFAULT 1500,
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

    CREATE TABLE IF NOT EXISTS store_daily_order_counters (
      store_id INTEGER NOT NULL,
      date_key TEXT NOT NULL,
      last_seq INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      PRIMARY KEY (store_id, date_key)
    );
  `);
}

function upgradeAdTablesForTargetingAndDynamicSlots(): void {
  // Rebuild legacy ad_videos / ad_banners once if old CHECK(slot_number BETWEEN 1 AND 10) exists
  if (tableExists('ad_videos') && !hasColumn('ad_videos', 'target_category')) {
    db.pragma('foreign_keys = OFF');
    const tx = db.transaction(() => {
      db.exec(`ALTER TABLE ad_videos RENAME TO ad_videos_old;`);
      db.exec(`
        CREATE TABLE ad_videos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          owner_type TEXT NOT NULL CHECK(owner_type IN ('developer')),
          store_id INTEGER,
          brand_key TEXT NOT NULL DEFAULT 'default',
          slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 200),
          title TEXT NOT NULL DEFAULT '',
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          duration_seconds REAL NOT NULL DEFAULT 0,
          file_size_bytes INTEGER NOT NULL DEFAULT 0,
          brand_name TEXT NOT NULL DEFAULT '',
          target_category TEXT NOT NULL DEFAULT '',
          target_province TEXT NOT NULL DEFAULT '',
          target_city TEXT NOT NULL DEFAULT '',
          target_store_ids TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );
        INSERT INTO ad_videos (
          id, owner_type, store_id, brand_key, slot_number, title, file_name, mime_type,
          duration_seconds, file_size_bytes, brand_name, created_at, updated_at
        )
        SELECT id, 'developer', NULL, COALESCE(brand_key, 'default'), slot_number, title, file_name, mime_type,
               duration_seconds, file_size_bytes, COALESCE(brand_name, ''), created_at, updated_at
        FROM ad_videos_old
        WHERE owner_type = 'developer' AND slot_number BETWEEN 1 AND 200;
        DROP TABLE ad_videos_old;
      `);
    });
    tx();
    db.pragma('foreign_keys = ON');
  }

  if (tableExists('ad_banners') && !hasColumn('ad_banners', 'target_category')) {
    db.pragma('foreign_keys = OFF');
    const tx = db.transaction(() => {
      db.exec(`ALTER TABLE ad_banners RENAME TO ad_banners_old;`);
      db.exec(`
        CREATE TABLE ad_banners (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          owner_type TEXT NOT NULL CHECK(owner_type IN ('developer')),
          store_id INTEGER,
          brand_key TEXT NOT NULL DEFAULT 'default',
          slot_number INTEGER NOT NULL CHECK(slot_number BETWEEN 1 AND 200),
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          file_size_bytes INTEGER NOT NULL DEFAULT 0,
          brand_name TEXT NOT NULL DEFAULT '',
          target_category TEXT NOT NULL DEFAULT '',
          target_province TEXT NOT NULL DEFAULT '',
          target_city TEXT NOT NULL DEFAULT '',
          target_store_ids TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        );
        INSERT INTO ad_banners (
          id, owner_type, store_id, brand_key, slot_number, file_name, mime_type,
          file_size_bytes, brand_name, created_at, updated_at
        )
        SELECT id, 'developer', NULL, COALESCE(brand_key, 'default'), slot_number, file_name, mime_type,
               file_size_bytes, COALESCE(brand_name, ''), created_at, updated_at
        FROM ad_banners_old
        WHERE owner_type = 'developer' AND slot_number BETWEEN 1 AND 200;
        DROP TABLE ad_banners_old;
      `);
    });
    tx();
    db.pragma('foreign_keys = ON');
  }

  db.exec(`
    DROP INDEX IF EXISTS idx_ad_videos_slot;
    DROP INDEX IF EXISTS idx_ad_videos_brand_slot;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_videos_dev_slot
      ON ad_videos(owner_type, slot_number);

    DROP INDEX IF EXISTS idx_ad_banners_slot;
    DROP INDEX IF EXISTS idx_ad_banners_brand_slot;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_banners_dev_slot
      ON ad_banners(owner_type, slot_number);
  `);
}

function ensureInventoryAndOrderColumns(): void {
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
  if (tableExists('sales_orders')) {
    const orderCols: Array<[string, string]> = [
      ['note', `TEXT NOT NULL DEFAULT ''`],
      ['status', `TEXT NOT NULL DEFAULT 'incoming'`],
      ['printed_at', `TEXT`],
      ['printer_name', `TEXT NOT NULL DEFAULT ''`],
      ['payment_method', `TEXT NOT NULL DEFAULT 'cash'`],
      ['payment_status', `TEXT NOT NULL DEFAULT 'waiting_cash'`],
      ['payment_channel', `TEXT NOT NULL DEFAULT ''`],
      ['payment_reference', `TEXT NOT NULL DEFAULT ''`],
      ['payment_target_summary', `TEXT NOT NULL DEFAULT ''`],
      ['qris_payload', `TEXT NOT NULL DEFAULT ''`],
      ['payment_verified_source', `TEXT NOT NULL DEFAULT ''`],
      ['payment_commit_hash', `TEXT NOT NULL DEFAULT ''`],
      ['payment_verification_proof', `TEXT NOT NULL DEFAULT ''`],
      ['paid_at', `TEXT`],
      ['payment_updated_at', `TEXT`],
      ['payment_expires_at', `TEXT`],
      ['service_fee', `INTEGER NOT NULL DEFAULT ${DEFAULT_SERVICE_FEE_TOTAL}`],
      ['developer_fee_share', `INTEGER NOT NULL DEFAULT ${DEFAULT_DEVELOPER_FEE_SHARE}`],
      ['store_fee_share', `INTEGER NOT NULL DEFAULT ${DEFAULT_STORE_FEE_SHARE}`],
      ['original_subtotal_amount', `INTEGER NOT NULL DEFAULT 0`],
      ['assigned_sprinter_id', `TEXT NOT NULL DEFAULT ''`],
      ['assigned_sprinter_user_id', `TEXT NOT NULL DEFAULT ''`],
      ['assigned_sprinter_name', `TEXT NOT NULL DEFAULT ''`],
      ['claimed_at', `TEXT`],
      ['preparing_started_at', `TEXT`],
      ['ready_at', `TEXT`],
      ['cancelled_at', `TEXT`],
      ['cancel_reason', `TEXT NOT NULL DEFAULT ''`],
      ['display_order_number', `TEXT NOT NULL DEFAULT ''`],
      ['order_sequence', `INTEGER NOT NULL DEFAULT 0`],
      ['order_date_key', `TEXT NOT NULL DEFAULT ''`],
    ];
    for (const [col, def] of orderCols) {
      if (!hasColumn('sales_orders', col)) {
        db.exec(`ALTER TABLE sales_orders ADD COLUMN ${col} ${def};`);
      }
    }
    db.exec(`UPDATE sales_orders SET original_subtotal_amount = subtotal_amount WHERE original_subtotal_amount = 0 AND subtotal_amount > 0;`);
    db.exec(
      `CREATE INDEX IF NOT EXISTS idx_sales_orders_store_status ON sales_orders(store_id, status, created_at);`
    );
    db.exec(
      `CREATE INDEX IF NOT EXISTS idx_sales_orders_payment_ref ON sales_orders(payment_reference);`
    );
  }
  if (tableExists('sales_order_items')) {
    if (!hasColumn('sales_order_items', 'variant')) {
      db.exec(`ALTER TABLE sales_order_items ADD COLUMN variant TEXT NOT NULL DEFAULT '';`);
    }
    if (!hasColumn('sales_order_items', 'prep_status')) {
      db.exec(`ALTER TABLE sales_order_items ADD COLUMN prep_status TEXT NOT NULL DEFAULT 'pending';`);
    }
    if (!hasColumn('sales_order_items', 'original_line_total')) {
      db.exec(`ALTER TABLE sales_order_items ADD COLUMN original_line_total INTEGER NOT NULL DEFAULT 0;`);
      db.exec(`UPDATE sales_order_items SET original_line_total = line_total WHERE original_line_total = 0 AND line_total > 0;`);
    }
    if (!hasColumn('sales_order_items', 'checked')) {
      db.exec(`ALTER TABLE sales_order_items ADD COLUMN checked INTEGER NOT NULL DEFAULT 0;`);
      db.exec(`UPDATE sales_order_items SET checked = 1 WHERE prep_status = 'ready';`);
    }
  }
}

// --- DEVELOPER AUTH & STORE MAPPING ---

export function verifyDeveloperPassword(password: string): boolean {
  const row = db.prepare(`SELECT password_hash FROM developer_auth WHERE id = 1`).get() as
    | { password_hash: string }
    | undefined;
  if (!row) return false;
  return verifyPasswordHash(password, row.password_hash);
}

function isStoreUsable(row: any): { valid: boolean; reason: string } {
  if (!row) {
    return { valid: false, reason: 'Toko tidak ditemukan.' };
  }
  if (!row.is_active) {
    return {
      valid: false,
      reason: 'Akun toko sedang dinonaktifkan sementara.',
    };
  }
  return { valid: true, reason: '' };
}

function mapStorePublic(row: any): StorePublicInfo {
  const check = isStoreUsable(row);
  return {
    id: Number(row.id),
    store_id: Number(row.id),
    userId: String(row.user_id || ''),
    ownerUserId: String(row.owner_user_id || ''),
    name: String(row.name || ''),
    ownerName: String(row.owner_name || ''),
    address: String(row.address || ''),
    province: String(row.province || ''),
    city: String(row.city || ''),
    businessCategory: String(row.business_category || ''),
    latitude: parseCoordinate(row.latitude),
    longitude: parseCoordinate(row.longitude),
    parentStoreId: row.parent_store_id ? Number(row.parent_store_id) : null,
    isBranch: Boolean(row.is_branch),
    branchLabel: String(row.branch_label || ''),
    isActive: Boolean(row.is_active),
    isOpen: row.is_open === undefined || row.is_open === null ? true : Boolean(row.is_open),
    isRegistered: Boolean(row.is_registered),
    isSubscriptionValid: check.valid,
    blockReason: check.reason,
    adMode: row.ad_mode === 'none' ? 'none' : 'developer',
    isAdPackageValid: false,
  };
}

function mapStoreAdmin(row: any): StoreAdminRecord {
  const base = mapStorePublic(row);
  return {
    ...base,
    productCount: Number(row.product_count ?? 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function listPublicStores(filters?: {
  province?: string;
  city?: string;
  businessCategory?: string;
  query?: string;
}): StorePublicInfo[] {
  const rows = db
    .prepare(
      `SELECT * FROM stores
       WHERE is_registered = 1 AND is_active = 1
       ORDER BY id ASC`
    )
    .all() as any[];
  let mapped = rows.map(mapStorePublic);

  if (filters) {
    const prov = normalizeStoreIdentity(filters.province || '');
    const city = normalizeStoreIdentity(filters.city || '');
    const cat = normalizeStoreIdentity(filters.businessCategory || '');
    const q = normalizeStoreIdentity(filters.query || '');
    mapped = mapped.filter((s) => {
      if (prov && normalizeStoreIdentity(s.province || '') !== prov) return false;
      if (city && normalizeStoreIdentity(s.city || '') !== city) return false;
      if (cat && normalizeStoreIdentity(s.businessCategory || '') !== cat) return false;
      if (q) {
        const hay = normalizeStoreIdentity(
          `${s.name} ${s.branchLabel || ''} ${s.address || ''} ${s.city || ''} ${s.province || ''} ${s.businessCategory || ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  return mapped;
}

export function listAllStoresForAdmin(): StoreAdminRecord[] {
  const rows = db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s
       WHERE s.is_registered = 1
       ORDER BY s.id DESC`
    )
    .all();
  return rows.map(mapStoreAdmin);
}

export function getStoreById(storeId: number): StorePublicInfo | null {
  const row = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId);
  return row ? mapStorePublic(row) : null;
}

export function listOwnerBranches(parentOrOwnerStoreId: number): StorePublicInfo[] {
  const current = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(parentOrOwnerStoreId) as any;
  if (!current) return [];
  const rootId = current.parent_store_id ? Number(current.parent_store_id) : Number(current.id);
  const ownerUid = String(current.owner_user_id || '').trim().toLowerCase();

  const rows = ownerUid
    ? (db
        .prepare(
          `SELECT * FROM stores
           WHERE is_registered = 1 AND (id = ? OR parent_store_id = ? OR LOWER(TRIM(owner_user_id)) = ?)
           ORDER BY is_branch ASC, id ASC`
        )
        .all(rootId, rootId, ownerUid) as any[])
    : (db
        .prepare(
          `SELECT * FROM stores
           WHERE is_registered = 1 AND (id = ? OR parent_store_id = ?)
           ORDER BY is_branch ASC, id ASC`
        )
        .all(rootId, rootId) as any[]);

  return rows.map(mapStorePublic);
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

function assertUserIdAvailableAcrossSystem(rawUserId: string, options?: { excludeStoreId?: number; allowOwnerSameId?: boolean }): void {
  const clean = rawUserId.trim().toLowerCase();
  if (!clean) {
    throw new Error('User ID wajib diisi.');
  }
  if (clean === '280308') {
    throw new Error('User ID 280308 dicadangkan khusus untuk Pengembang.');
  }

  const storeConflict = options?.excludeStoreId
    ? db
        .prepare(
          `SELECT id FROM stores
           WHERE (LOWER(TRIM(user_id)) = ? OR (? = 0 AND TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?))
             AND id != ?`
        )
        .get(clean, options.allowOwnerSameId ? 1 : 0, clean, options.excludeStoreId)
    : db
        .prepare(
          `SELECT id FROM stores
           WHERE LOWER(TRIM(user_id)) = ? OR (? = 0 AND TRIM(owner_user_id) != '' AND LOWER(TRIM(owner_user_id)) = ?)`
        )
        .get(clean, options?.allowOwnerSameId ? 1 : 0, clean);

  if (storeConflict) {
    throw new Error('User ID sudah terdaftar pada akun toko lain.');
  }

  const staffConflict = db
    .prepare(`SELECT id FROM store_staff_accounts WHERE LOWER(TRIM(user_id)) = ?`)
    .get(clean);
  if (staffConflict) {
    throw new Error('User ID sudah terdaftar pada akun pegawai toko.');
  }

  const consumerConflict = db
    .prepare(`SELECT id FROM consumers WHERE LOWER(TRIM(user_id)) = ?`)
    .get(clean);
  if (consumerConflict) {
    throw new Error('User ID sudah terdaftar pada akun konsumen.');
  }
}

export function assertNoDuplicateStoreNameOrAddress(
  name: string,
  address: string,
  excludeStoreId?: number
): void {
  const normName = normalizeStoreIdentity(name);
  const normAddr = normalizeStoreIdentity(address);
  if (!normName || !normAddr) {
    throw new Error('Nama toko dan alamat toko wajib diisi.');
  }
  const existing = excludeStoreId
    ? (db
        .prepare(
          `SELECT id, name, address FROM stores
           WHERE id != ? AND is_registered = 1 AND (name_normalized = ? OR address_normalized = ?)`
        )
        .get(excludeStoreId, normName, normAddr) as any)
    : (db
        .prepare(
          `SELECT id, name, address FROM stores
           WHERE is_registered = 1 AND (name_normalized = ? OR address_normalized = ?)`
        )
        .get(normName, normAddr) as any);

  if (existing) {
    if (normalizeStoreIdentity(existing.name) === normName) {
      throw new Error(`Nama toko "${name.trim()}" sudah terdaftar di Duluin.`);
    }
    throw new Error(`Alamat toko tersebut sudah terdaftar untuk toko "${existing.name}".`);
  }
}

// --- CONSUMERS AUTH ---

export function registerConsumer(input: {
  name: string;
  phone: string;
  userId: string;
  password: string;
}): ConsumerAccount {
  const name = String(input.name || '').trim().slice(0, 120);
  const phone = String(input.phone || '').trim().slice(0, 40);
  const userId = String(input.userId || '').trim();
  const password = String(input.password || '').trim();

  if (!name || !phone || !userId || !password) {
    throw new Error('Nama, No. HP, User ID, dan password wajib diisi.');
  }
  if (password.length < 4) {
    throw new Error('Password minimal 4 karakter.');
  }

  assertUserIdAvailableAcrossSystem(userId);

  const id = `cons_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO consumers (id, name, phone, user_id, password_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, name, phone, userId, passwordHash, nowIso, nowIso);

  return {
    id,
    name,
    phone,
    userId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function verifyConsumerLogin(
  userId: string,
  password: string
): { ok: boolean; notFound?: boolean; consumer?: ConsumerAccount; error?: string } {
  const cleanUser = userId.trim().toLowerCase();
  if (!cleanUser || !password) {
    return { ok: false, notFound: true, error: 'User ID dan password wajib diisi.' };
  }
  const row = db
    .prepare(`SELECT * FROM consumers WHERE LOWER(TRIM(user_id)) = ?`)
    .get(cleanUser) as any;

  if (!row) {
    return { ok: false, notFound: true, error: 'User ID Konsumen tidak terdaftar.' };
  }
  if (!verifyPasswordHash(password, row.password_hash)) {
    return { ok: false, error: 'Password Konsumen salah.' };
  }
  return {
    ok: true,
    consumer: {
      id: String(row.id),
      name: String(row.name),
      phone: String(row.phone || ''),
      userId: String(row.user_id),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    },
  };
}

export function getConsumerById(consumerId: string): ConsumerAccount | null {
  const cleanId = String(consumerId || '').trim();
  if (!cleanId) return null;
  const row = db.prepare(`SELECT * FROM consumers WHERE id = ?`).get(cleanId) as any;
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone || ''),
    userId: String(row.user_id),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// --- FREE STORE REGISTRATION & OWNER BRANCHES ---

export function registerFreeStore(input: {
  name: string;
  ownerName: string;
  address: string;
  province: string;
  city: string;
  businessCategory: string;
  userId: string;
  password: string;
  latitude: number;
  longitude: number;
}): StoreAdminRecord {
  const cleanName = String(input.name || '').trim().slice(0, 120);
  const cleanOwnerName = String(input.ownerName || '').trim().slice(0, 120);
  const cleanAddress = String(input.address || '').trim().slice(0, 300);
  const cleanProvince = String(input.province || '').trim().slice(0, 100);
  const cleanCity = String(input.city || '').trim().slice(0, 100);
  const cleanCategory = String(input.businessCategory || '').trim().slice(0, 100);
  const cleanUserId = String(input.userId || '').trim();
  const cleanPassword = String(input.password || '').trim();
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);

  if (
    !cleanName ||
    !cleanOwnerName ||
    !cleanAddress ||
    !cleanProvince ||
    !cleanCity ||
    !cleanCategory ||
    !cleanUserId ||
    !cleanPassword
  ) {
    throw new Error('Seluruh kolom pendaftaran toko wajib diisi.');
  }
  if (cleanPassword.length < 4) {
    throw new Error('Password toko minimal 4 karakter.');
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    throw new Error('Koordinat lokasi toko (Latitude & Longitude) wajib diisi dengan valid.');
  }

  assertNoDuplicateStoreNameOrAddress(cleanName, cleanAddress);
  assertUserIdAvailableAcrossSystem(cleanUserId);

  const storeCode = `DLN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const passwordHash = hashPassword(cleanPassword);
  const staffPlaceholderUser = `${cleanUserId}__staff_primary`;
  const nowIso = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO stores (
         store_code, user_id, owner_user_id, name, owner_name, address, province, city,
         business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
         name_normalized, address_normalized, staff_password_hash, owner_password_hash,
         is_active, is_registered, is_trial, ad_mode, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, '', ?, ?, ?, ?, 1, 1, 0, 'developer', ?, ?)`
    )
    .run(
      storeCode,
      staffPlaceholderUser,
      cleanUserId,
      cleanName,
      cleanOwnerName,
      cleanAddress,
      cleanProvince,
      cleanCity,
      cleanCategory,
      lat,
      lng,
      normalizeStoreIdentity(cleanName),
      normalizeStoreIdentity(cleanAddress),
      passwordHash,
      passwordHash,
      nowIso,
      nowIso
    );

  const createdId = Number(info.lastInsertRowid);
  const createdRow = db
    .prepare(`SELECT s.*, 0 as product_count FROM stores s WHERE s.id = ?`)
    .get(createdId);
  return mapStoreAdmin(createdRow);
}

export function createBranchStore(
  parentStoreId: number,
  input: {
    branchLabel: string;
    address: string;
    province: string;
    city: string;
    businessCategory: string;
    latitude: number;
    longitude: number;
  }
): StoreAdminRecord {
  const parent = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(parentStoreId) as any;
  if (!parent) {
    throw new Error('Toko induk tidak ditemukan.');
  }
  const rootId = parent.parent_store_id ? Number(parent.parent_store_id) : Number(parent.id);
  const root =
    rootId === parent.id
      ? parent
      : (db.prepare(`SELECT * FROM stores WHERE id = ?`).get(rootId) as any) || parent;

  const branchLabel = String(input.branchLabel || '').trim().slice(0, 120);
  const address = String(input.address || '').trim().slice(0, 300);
  const province = String(input.province || '').trim().slice(0, 100);
  const city = String(input.city || '').trim().slice(0, 100);
  const businessCategory =
    String(input.businessCategory || root.business_category || '').trim().slice(0, 100);
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);

  if (!branchLabel || !address || !province || !city || !businessCategory) {
    throw new Error('Nama cabang, alamat, provinsi, kota, dan kategori usaha wajib diisi.');
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    throw new Error('Koordinat lokasi cabang wajib valid.');
  }

  const fullBranchName = `${root.name} - ${branchLabel}`.slice(0, 140);
  assertNoDuplicateStoreNameOrAddress(fullBranchName, address);

  const storeCode = `BR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const branchUserId = `${root.owner_user_id || root.user_id}_branch_${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO stores (
         store_code, user_id, owner_user_id, name, owner_name, address, province, city,
         business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
         name_normalized, address_normalized, staff_password_hash, owner_password_hash,
         is_active, is_registered, is_trial, ad_mode, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 1, 1, 0, 'developer', ?, ?)`
    )
    .run(
      storeCode,
      branchUserId,
      root.owner_user_id || '',
      fullBranchName,
      root.owner_name || '',
      address,
      province,
      city,
      businessCategory,
      lat,
      lng,
      root.id,
      branchLabel,
      normalizeStoreIdentity(fullBranchName),
      normalizeStoreIdentity(address),
      root.staff_password_hash || '',
      root.owner_password_hash || '',
      nowIso,
      nowIso
    );

  const createdId = Number(info.lastInsertRowid);
  const createdRow = db
    .prepare(`SELECT s.*, 0 as product_count FROM stores s WHERE s.id = ?`)
    .get(createdId);
  return mapStoreAdmin(createdRow);
}

// --- OWNER STAFF ACCOUNT MANAGEMENT ---

function normalizeStaffAccountRole(raw: unknown): StaffAccountRole {
  return String(raw || '').trim().toLowerCase() === 'sprinter' ? 'sprinter' : 'staff';
}

function mapStaffAccountRow(row: any): StoreStaffAccount {
  return {
    id: String(row.id),
    storeId: Number(row.store_id),
    parentStoreId: row.parent_store_id ? Number(row.parent_store_id) : null,
    userId: String(row.user_id),
    name: String(row.name || ''),
    role: normalizeStaffAccountRole(row.role),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listStoreStaffAccounts(ownerStoreId: number): StoreStaffAccount[] {
  const branches = listOwnerBranches(ownerStoreId);
  const branchIds = branches.map((b) => b.id);
  if (branchIds.length === 0) return [];
  const placeholders = branchIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT * FROM store_staff_accounts
       WHERE store_id IN (${placeholders})
       ORDER BY created_at DESC`
    )
    .all(...branchIds) as any[];
  return rows.map(mapStaffAccountRow);
}

export function createStoreStaffAccount(
  ownerStoreId: number,
  input: {
    storeId?: number;
    userId: string;
    password: string;
    name: string;
    role?: StaffAccountRole;
  }
): StoreStaffAccount {
  const branches = listOwnerBranches(ownerStoreId);
  const targetStoreId =
    input.storeId && branches.some((b) => b.id === Number(input.storeId))
      ? Number(input.storeId)
      : ownerStoreId;
  const targetBranch = branches.find((b) => b.id === targetStoreId);
  const rootParentId = targetBranch?.parentStoreId || targetBranch?.id || ownerStoreId;

  const userId = String(input.userId || '').trim();
  const password = String(input.password || '').trim();
  const name = String(input.name || '').trim().slice(0, 120);
  const role = normalizeStaffAccountRole(input.role);

  if (!userId || !password || !name) {
    throw new Error('Nama akun, User ID, dan password wajib diisi.');
  }
  if (password.length < 4) {
    throw new Error('Password akun minimal 4 karakter.');
  }

  assertUserIdAvailableAcrossSystem(userId);

  const id = `stf_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(password);

  db.prepare(
    `INSERT INTO store_staff_accounts (
       id, store_id, parent_store_id, user_id, name, role, password_hash, is_active, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(id, targetStoreId, rootParentId, userId, name, role, passwordHash, nowIso, nowIso);

  const row = db.prepare(`SELECT * FROM store_staff_accounts WHERE id = ?`).get(id);
  return mapStaffAccountRow(row);
}

export function toggleStoreStaffAccountActive(
  ownerStoreId: number,
  staffAccountId: string,
  isActive: boolean
): StoreStaffAccount | null {
  const branches = listOwnerBranches(ownerStoreId);
  const branchIds = new Set(branches.map((b) => b.id));
  const row = db
    .prepare(`SELECT store_id FROM store_staff_accounts WHERE id = ?`)
    .get(staffAccountId) as { store_id: number } | undefined;
  if (!row || !branchIds.has(Number(row.store_id))) {
    return null;
  }
  const nowIso = new Date().toISOString();
  db.prepare(`UPDATE store_staff_accounts SET is_active = ?, updated_at = ? WHERE id = ?`).run(
    isActive ? 1 : 0,
    nowIso,
    staffAccountId
  );
  const updated = db.prepare(`SELECT * FROM store_staff_accounts WHERE id = ?`).get(staffAccountId);
  return updated ? mapStaffAccountRow(updated) : null;
}

export function deleteStoreStaffAccount(ownerStoreId: number, staffAccountId: string): boolean {
  const branches = listOwnerBranches(ownerStoreId);
  const branchIds = new Set(branches.map((b) => b.id));
  const row = db
    .prepare(`SELECT store_id FROM store_staff_accounts WHERE id = ?`)
    .get(staffAccountId) as { store_id: number } | undefined;
  if (!row || !branchIds.has(Number(row.store_id))) {
    return false;
  }
  const info = db.prepare(`DELETE FROM store_staff_accounts WHERE id = ?`).run(staffAccountId);
  return info.changes > 0;
}

export function getStoreStaffAccountById(staffAccountId: string): StoreStaffAccount | null {
  const cleanId = String(staffAccountId || '').trim();
  if (!cleanId) return null;
  const row = db.prepare(`SELECT * FROM store_staff_accounts WHERE id = ?`).get(cleanId) as any;
  return row ? mapStaffAccountRow(row) : null;
}

// --- UNIFIED AUTH & ROLE RESOLUTION ---

export function verifyStoreStaffLogin(
  userId: string,
  password: string
): {
  ok: boolean;
  notFound?: boolean;
  store?: StorePublicInfo;
  staffAccount?: StoreStaffAccount;
  error?: string;
} {
  const normalizedUser = userId.trim().toLowerCase();
  if (!normalizedUser) {
    return { ok: false, notFound: true, error: 'User ID wajib diisi.' };
  }

  // 1. Check dedicated store_staff_accounts created by Owner (Kasir & Sprinter)
  const staffRow = db
    .prepare(`SELECT * FROM store_staff_accounts WHERE LOWER(TRIM(user_id)) = ?`)
    .get(normalizedUser) as any;
  if (staffRow) {
    const mappedStaff = mapStaffAccountRow(staffRow);
    if (!staffRow.is_active) {
      return {
        ok: false,
        error:
          mappedStaff.role === 'sprinter'
            ? 'Akun Sprinter ini sedang dinonaktifkan oleh Owner.'
            : 'Akun pegawai ini sedang dinonaktifkan oleh Owner.',
      };
    }
    if (!verifyPasswordHash(password, staffRow.password_hash)) {
      return { ok: false, error: 'Password salah.' };
    }
    const storeRow = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(staffRow.store_id) as any;
    const check = isStoreUsable(storeRow);
    if (!check.valid) {
      return { ok: false, error: check.reason };
    }
    return {
      ok: true,
      store: mapStorePublic(storeRow),
      staffAccount: mappedStaff,
    };
  }

  // 2. Check legacy primary store.user_id
  const row = db
    .prepare(`SELECT * FROM stores WHERE LOWER(TRIM(user_id)) = ?`)
    .get(normalizedUser) as any;

  if (!row) {
    return {
      ok: false,
      notFound: true,
      error: 'User ID Pegawai tidak terdaftar.',
    };
  }

  const check = isStoreUsable(row);
  if (!check.valid) {
    return { ok: false, error: check.reason };
  }

  if (typeof row.staff_password_hash !== 'string' || !row.staff_password_hash.includes(':')) {
    return { ok: false, notFound: true, error: 'Password pegawai belum dikonfigurasi.' };
  }
  if (!verifyPasswordHash(password, row.staff_password_hash)) {
    return { ok: false, error: 'Password pegawai salah.' };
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

  const row = expectedStoreId
    ? (db
        .prepare(
          `SELECT * FROM stores
           WHERE id = ? AND LOWER(TRIM(owner_user_id)) = ? AND TRIM(owner_user_id) != ''`
        )
        .get(expectedStoreId, normalizedUser) as any)
    : (db
        .prepare(
          `SELECT * FROM stores
           WHERE LOWER(TRIM(owner_user_id)) = ? AND TRIM(owner_user_id) != ''
           ORDER BY is_branch ASC, id ASC
           LIMIT 1`
        )
        .get(normalizedUser) as any);

  if (!row) {
    return {
      ok: false,
      notFound: true,
      error: expectedStoreId
        ? 'User ID Owner tersebut bukan pemilik toko/cabang ini.'
        : 'User ID Owner toko tidak terdaftar.',
    };
  }

  const check = isStoreUsable(row);
  if (!check.valid) {
    return { ok: false, error: check.reason };
  }

  if (typeof row.owner_password_hash !== 'string' || !row.owner_password_hash.includes(':')) {
    return { ok: false, notFound: true, error: 'Password Owner belum diinisialisasi.' };
  }
  if (!verifyPasswordHash(password, row.owner_password_hash)) {
    return { ok: false, error: 'Password Owner salah.' };
  }

  return { ok: true, store: mapStorePublic(row) };
}

export function verifyUniversalLogin(
  userId: string,
  password: string,
  contextHint?: 'consumer' | 'store'
): {
  ok: boolean;
  role?: 'staff' | 'sprinter' | 'owner' | 'consumer';
  store?: StorePublicInfo;
  consumer?: ConsumerAccount;
  staffAccount?: StoreStaffAccount;
  notFound?: boolean;
  error?: string;
} {
  // Always detect Staff / Sprinter first so store workers route directly to their portal
  const staffRes = verifyStoreStaffLogin(userId, password);
  if (staffRes.ok && staffRes.store) {
    const resolvedRole = staffRes.staffAccount?.role === 'sprinter' ? 'sprinter' : 'staff';
    return {
      ok: true,
      role: resolvedRole,
      store: staffRes.store,
      staffAccount: staffRes.staffAccount,
    };
  }
  if (!staffRes.notFound) {
    return { ok: false, error: staffRes.error };
  }

  if (contextHint === 'store') {
    const ownerRes = verifyStoreOwnerLogin(userId, password);
    if (ownerRes.ok && ownerRes.store) {
      return { ok: true, role: 'owner', store: ownerRes.store };
    }
    if (!ownerRes.notFound) {
      return { ok: false, error: ownerRes.error };
    }

    const consRes = verifyConsumerLogin(userId, password);
    if (consRes.ok && consRes.consumer) {
      return { ok: true, role: 'consumer', consumer: consRes.consumer };
    }
    return {
      ok: false,
      notFound: consRes.notFound,
      error: consRes.notFound ? 'User ID tidak ditemukan di Toko maupun Pegawai.' : consRes.error,
    };
  }

  // Consumer login form: check Consumer, then Owner as fallback
  const consRes = verifyConsumerLogin(userId, password);
  if (consRes.ok && consRes.consumer) {
    return { ok: true, role: 'consumer', consumer: consRes.consumer };
  }
  if (!consRes.notFound) {
    return { ok: false, error: consRes.error };
  }

  const ownerRes = verifyStoreOwnerLogin(userId, password);
  if (ownerRes.ok && ownerRes.store) {
    return { ok: true, role: 'owner', store: ownerRes.store };
  }

  return {
    ok: false,
    notFound: true,
    error: 'User ID belum terdaftar. Silakan periksa kembali atau Register akun baru.',
  };
}

export function updateStoreDetails(
  storeId: number,
  input: {
    name: string;
    userId?: string;
    newStaffPassword?: string;
    ownerUserId?: string;
    newOwnerPassword?: string;
    ownerName?: string;
    address?: string;
    province?: string;
    city?: string;
    businessCategory?: string;
    latitude?: number | null;
    longitude?: number | null;
    isActive?: boolean;
  }
): StoreAdminRecord | null {
  const existing = db.prepare(`SELECT * FROM stores WHERE id = ?`).get(storeId) as any;
  if (!existing) return null;

  const cleanName = input.name.trim();
  const cleanAddress =
    typeof input.address === 'string' ? input.address.trim() : String(existing.address || '');
  if (cleanAddress) {
    assertNoDuplicateStoreNameOrAddress(cleanName, cleanAddress, storeId);
  }

  const cleanUser =
    typeof input.userId === 'string' && input.userId.trim() ? input.userId.trim() : existing.user_id;
  const cleanOwnerUser =
    typeof input.ownerUserId === 'string'
      ? input.ownerUserId.trim()
      : existing.owner_user_id || '';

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
     SET name = ?, user_id = ?, owner_user_id = ?, owner_name = ?, address = ?, province = ?, city = ?,
         business_category = ?, latitude = ?, longitude = ?,
         name_normalized = ?, address_normalized = ?,
         staff_password_hash = ?, owner_password_hash = ?, is_active = ?, is_registered = 1,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(
    cleanName,
    cleanUser,
    cleanOwnerUser,
    typeof input.ownerName === 'string' ? input.ownerName.trim() : existing.owner_name || '',
    cleanAddress,
    typeof input.province === 'string' ? input.province.trim() : existing.province || '',
    typeof input.city === 'string' ? input.city.trim() : existing.city || '',
    typeof input.businessCategory === 'string'
      ? input.businessCategory.trim()
      : existing.business_category || '',
    input.latitude !== undefined ? parseCoordinate(input.latitude) : existing.latitude,
    input.longitude !== undefined ? parseCoordinate(input.longitude) : existing.longitude,
    normalizeStoreIdentity(cleanName),
    normalizeStoreIdentity(cleanAddress),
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

export function setStoreOpenStatus(storeId: number, isOpen: boolean): StoreAdminRecord | null {
  const info = db
    .prepare(
      `UPDATE stores SET is_open = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
    )
    .run(isOpen ? 1 : 0, storeId);
  if (info.changes === 0) return null;
  const row = db
    .prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) as product_count
       FROM stores s WHERE s.id = ?`
    )
    .get(storeId);
  return mapStoreAdmin(row);
}

export function deleteStorePermanently(storeId: number): boolean {
  const info = db.prepare(`DELETE FROM stores WHERE id = ?`).run(storeId);
  return info.changes > 0;
}

export function ensureCloudStoreInLocalDb(input: {
  id: number;
  storeCode?: string;
  userId?: string;
  ownerUserId?: string;
  name?: string;
  ownerName?: string;
  address?: string;
  province?: string;
  city?: string;
  businessCategory?: string;
  latitude?: number | null;
  longitude?: number | null;
  parentStoreId?: number | null;
  isBranch?: boolean;
  branchLabel?: string;
  isActive?: boolean;
  isOpen?: boolean;
  isTrial?: boolean;
  adMode?: string;
  createdAt?: string;
  updatedAt?: string;
}): StorePublicInfo | null {
  const storeId = Number(input.id);
  if (!Number.isInteger(storeId) || storeId <= 0) return null;

  const existing = getStoreById(storeId);
  if (existing) return existing;

  const cleanName = String(input.name || `Toko #${storeId}`).trim().slice(0, 140) || `Toko #${storeId}`;
  const cleanAddress = String(input.address || '').trim().slice(0, 300);
  const baseCode = String(input.storeCode || `DLN-${storeId}`).trim().slice(0, 60) || `DLN-${storeId}`;
  const baseUserId = String(input.userId || `store_${storeId}`).trim().slice(0, 80) || `store_${storeId}`;
  const ownerUserId = String(input.ownerUserId || '').trim().slice(0, 80);
  const nowIso = new Date().toISOString();

  const codeTaken = db.prepare(`SELECT id FROM stores WHERE store_code = ?`).get(baseCode);
  const userTaken = db.prepare(`SELECT id FROM stores WHERE user_id = ?`).get(baseUserId);
  const storeCode = codeTaken ? `${baseCode}-${storeId}` : baseCode;
  const userId = userTaken ? `${baseUserId}__${storeId}` : baseUserId;

  try {
    db.prepare(
      `INSERT OR IGNORE INTO stores (
         id, store_code, user_id, owner_user_id, name, owner_name, address, province, city,
         business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
         name_normalized, address_normalized, staff_password_hash, owner_password_hash,
         is_active, is_open, is_registered, is_trial, ad_mode, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, 1, ?, ?, ?, ?)`
    ).run(
      storeId,
      storeCode,
      userId,
      ownerUserId,
      cleanName,
      String(input.ownerName || '').trim().slice(0, 120),
      cleanAddress,
      String(input.province || '').trim().slice(0, 100),
      String(input.city || '').trim().slice(0, 100),
      String(input.businessCategory || '').trim().slice(0, 100),
      parseCoordinate(input.latitude),
      parseCoordinate(input.longitude),
      input.parentStoreId && Number(input.parentStoreId) > 0 ? Number(input.parentStoreId) : null,
      input.isBranch ? 1 : 0,
      String(input.branchLabel || '').trim().slice(0, 120),
      normalizeStoreIdentity(cleanName),
      normalizeStoreIdentity(cleanAddress),
      input.isActive === false ? 0 : 1,
      input.isOpen === false ? 0 : 1,
      input.isTrial ? 1 : 0,
      input.adMode === 'store' ? 'store' : 'developer',
      input.createdAt || nowIso,
      input.updatedAt || nowIso
    );
  } catch {
    // Ignore race condition on concurrent hydration
  }

  return getStoreById(storeId);
}

// --- DEVELOPER BUSINESS CATEGORIES (KATEGORI USAHA) ---

export function listBusinessCategories(): BusinessCategoryRecord[] {
  const rows = db
    .prepare(`SELECT * FROM business_categories ORDER BY is_default DESC, name ASC`)
    .all() as any[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    isDefault: Boolean(r.is_default),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function createBusinessCategory(name: string): BusinessCategoryRecord {
  const cleanName = String(name || '').trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama kategori usaha wajib diisi.');
  }
  const slug = slugifyCategoryName(cleanName);
  const existing = db
    .prepare(
      `SELECT id FROM business_categories WHERE slug = ? OR LOWER(TRIM(name)) = LOWER(TRIM(?))`
    )
    .get(slug, cleanName);
  if (existing) {
    throw new Error(`Kategori usaha "${cleanName}" sudah tersedia.`);
  }
  const id = `cat_${slug}_${Date.now().toString(36).slice(-4)}`;
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO business_categories (id, name, slug, is_default, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?)`
  ).run(id, cleanName, slug, nowIso, nowIso);

  return {
    id,
    name: cleanName,
    slug,
    isDefault: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function deleteBusinessCategory(id: string): boolean {
  const info = db.prepare(`DELETE FROM business_categories WHERE id = ?`).run(id);
  return info.changes > 0;
}

// --- DEVELOPER-ONLY TARGETED DYNAMIC ADS ---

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

function mapAdVideo(row: any): AdVideoRecord {
  return {
    id: row.id,
    ownerType: 'developer',
    storeId: null,
    brandKey: normalizeAdBrandKey(row.brand_key, row.brand_name),
    slotNumber: Number(row.slot_number),
    videoUrl: `/api/videos/${encodeURIComponent(row.file_name)}`,
    mimeType: row.mime_type,
    durationSeconds: Number(row.duration_seconds ?? 0),
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    brandName: row.brand_name || '',
    targetCategory: row.target_category || '',
    targetProvince: row.target_province || '',
    targetCity: row.target_city || '',
    targetStoreIds: parseTargetStoreIdsJson(row.target_store_ids),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdBanner(row: any): AdBannerRecord {
  return {
    id: row.id,
    ownerType: 'developer',
    storeId: null,
    brandKey: normalizeAdBrandKey(row.brand_key, row.brand_name),
    slotNumber: Number(row.slot_number),
    imageUrl: `/api/banners/${encodeURIComponent(row.file_name)}`,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    brandName: row.brand_name || '',
    targetCategory: row.target_category || '',
    targetProvince: row.target_province || '',
    targetCity: row.target_city || '',
    targetStoreIds: parseTargetStoreIdsJson(row.target_store_ids),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listAdBanners(
  _ownerType: 'developer' = 'developer',
  _storeId: number | null = null
): AdBannerRecord[] {
  const rows = db
    .prepare(`SELECT * FROM ad_banners WHERE owner_type = 'developer' ORDER BY slot_number ASC, updated_at ASC`)
    .all();
  return rows.map(mapAdBanner);
}

export function upsertAdBanner(input: {
  ownerType?: 'developer';
  storeId?: number | null;
  brandKey?: string;
  slotNumber: number;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  brandName?: string;
  targetCategory?: string;
  targetProvince?: string;
  targetCity?: string;
  targetStoreIds?: number[];
}): AdBannerRecord {
  const slotNumber = Math.max(1, Math.min(200, Math.round(Number(input.slotNumber) || 1)));
  const brandName = (input.brandName || '').trim().slice(0, 80);
  const brandKey = normalizeAdBrandKey(input.brandKey || `slot-${slotNumber}`, brandName);
  const targetCategory = String(input.targetCategory || '').trim().slice(0, 100);
  const targetProvince = String(input.targetProvince || '').trim().slice(0, 100);
  const targetCity = String(input.targetCity || '').trim().slice(0, 100);
  const targetStoreIdsJson = JSON.stringify(parseTargetStoreIdsJson(input.targetStoreIds));

  const existing = db
    .prepare(`SELECT id, file_name FROM ad_banners WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as { id: number; file_name: string } | undefined;

  if (existing) {
    removeBannerFileSilently(existing.file_name);
    db.prepare(
      `UPDATE ad_banners
       SET brand_key = ?, file_name = ?, mime_type = ?, file_size_bytes = ?, brand_name = ?,
           target_category = ?, target_province = ?, target_city = ?, target_store_ids = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(
      brandKey,
      input.fileName,
      input.mimeType,
      input.fileSizeBytes,
      brandName,
      targetCategory,
      targetProvince,
      targetCity,
      targetStoreIdsJson,
      existing.id
    );
    const updated = db.prepare(`SELECT * FROM ad_banners WHERE id = ?`).get(existing.id);
    return mapAdBanner(updated);
  }

  const info = db
    .prepare(
      `INSERT INTO ad_banners (
         owner_type, store_id, brand_key, slot_number, file_name, mime_type, file_size_bytes,
         brand_name, target_category, target_province, target_city, target_store_ids
       ) VALUES ('developer', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      brandKey,
      slotNumber,
      input.fileName,
      input.mimeType,
      input.fileSizeBytes,
      brandName,
      targetCategory,
      targetProvince,
      targetCity,
      targetStoreIdsJson
    );
  const created = db.prepare(`SELECT * FROM ad_banners WHERE id = ?`).get(info.lastInsertRowid);
  return mapAdBanner(created);
}

export function updateAdBannerTargeting(
  slotNumber: number,
  targeting: {
    brandName?: string;
    targetCategory?: string;
    targetProvince?: string;
    targetCity?: string;
    targetStoreIds?: number[];
  }
): AdBannerRecord | null {
  const existing = db
    .prepare(`SELECT * FROM ad_banners WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as any;
  if (!existing) return null;

  const brandName =
    typeof targeting.brandName === 'string'
      ? targeting.brandName.trim().slice(0, 80)
      : String(existing.brand_name || '');
  const targetCategory =
    typeof targeting.targetCategory === 'string'
      ? targeting.targetCategory.trim().slice(0, 100)
      : String(existing.target_category || '');
  const targetProvince =
    typeof targeting.targetProvince === 'string'
      ? targeting.targetProvince.trim().slice(0, 100)
      : String(existing.target_province || '');
  const targetCity =
    typeof targeting.targetCity === 'string'
      ? targeting.targetCity.trim().slice(0, 100)
      : String(existing.target_city || '');
  const targetStoreIdsJson =
    targeting.targetStoreIds !== undefined
      ? JSON.stringify(parseTargetStoreIdsJson(targeting.targetStoreIds))
      : String(existing.target_store_ids || '[]');

  db.prepare(
    `UPDATE ad_banners
     SET brand_name = ?, target_category = ?, target_province = ?, target_city = ?, target_store_ids = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(brandName, targetCategory, targetProvince, targetCity, targetStoreIdsJson, existing.id);

  const updated = db.prepare(`SELECT * FROM ad_banners WHERE id = ?`).get(existing.id);
  return mapAdBanner(updated);
}

export function deleteAdBannerSlot(
  _ownerType: 'developer',
  _storeId: number | null,
  slotNumber: number
): boolean {
  const existing = db
    .prepare(`SELECT id, file_name FROM ad_banners WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as { id: number; file_name: string } | undefined;

  if (!existing) return false;
  removeBannerFileSilently(existing.file_name);
  db.prepare(`DELETE FROM ad_banners WHERE id = ?`).run(existing.id);
  return true;
}

export function listAdVideos(
  _ownerType: 'developer' = 'developer',
  _storeId: number | null = null
): AdVideoRecord[] {
  const rows = db
    .prepare(`SELECT * FROM ad_videos WHERE owner_type = 'developer' ORDER BY slot_number ASC, updated_at ASC`)
    .all();
  return rows.map(mapAdVideo);
}

export function upsertAdVideo(input: {
  ownerType?: 'developer';
  storeId?: number | null;
  brandKey?: string;
  slotNumber: number;
  title: string;
  fileName: string;
  mimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  brandName?: string;
  targetCategory?: string;
  targetProvince?: string;
  targetCity?: string;
  targetStoreIds?: number[];
}): AdVideoRecord {
  const slotNumber = Math.max(1, Math.min(200, Math.round(Number(input.slotNumber) || 1)));
  const brandName = (input.brandName || '').trim().slice(0, 80);
  const brandKey = normalizeAdBrandKey(input.brandKey || `slot-${slotNumber}`, brandName);
  const targetCategory = String(input.targetCategory || '').trim().slice(0, 100);
  const targetProvince = String(input.targetProvince || '').trim().slice(0, 100);
  const targetCity = String(input.targetCity || '').trim().slice(0, 100);
  const targetStoreIdsJson = JSON.stringify(parseTargetStoreIdsJson(input.targetStoreIds));

  const existing = db
    .prepare(`SELECT id, file_name FROM ad_videos WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as { id: number; file_name: string } | undefined;

  if (existing) {
    removeVideoFileSilently(existing.file_name);
    db.prepare(
      `UPDATE ad_videos
       SET brand_key = ?, title = ?, file_name = ?, mime_type = ?, duration_seconds = ?, file_size_bytes = ?,
           brand_name = ?, target_category = ?, target_province = ?, target_city = ?, target_store_ids = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(
      brandKey,
      input.title,
      input.fileName,
      input.mimeType,
      input.durationSeconds,
      input.fileSizeBytes,
      brandName,
      targetCategory,
      targetProvince,
      targetCity,
      targetStoreIdsJson,
      existing.id
    );
    const updated = db.prepare(`SELECT * FROM ad_videos WHERE id = ?`).get(existing.id);
    return mapAdVideo(updated);
  }

  const info = db
    .prepare(
      `INSERT INTO ad_videos (
         owner_type, store_id, brand_key, slot_number, title, file_name, mime_type, duration_seconds,
         file_size_bytes, brand_name, target_category, target_province, target_city, target_store_ids
       ) VALUES ('developer', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      brandKey,
      slotNumber,
      input.title,
      input.fileName,
      input.mimeType,
      input.durationSeconds,
      input.fileSizeBytes,
      brandName,
      targetCategory,
      targetProvince,
      targetCity,
      targetStoreIdsJson
    );
  const created = db.prepare(`SELECT * FROM ad_videos WHERE id = ?`).get(info.lastInsertRowid);
  return mapAdVideo(created);
}

export function updateAdVideoTargeting(
  slotNumber: number,
  targeting: {
    brandName?: string;
    targetCategory?: string;
    targetProvince?: string;
    targetCity?: string;
    targetStoreIds?: number[];
  }
): AdVideoRecord | null {
  const existing = db
    .prepare(`SELECT * FROM ad_videos WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as any;
  if (!existing) return null;

  const brandName =
    typeof targeting.brandName === 'string'
      ? targeting.brandName.trim().slice(0, 80)
      : String(existing.brand_name || '');
  const targetCategory =
    typeof targeting.targetCategory === 'string'
      ? targeting.targetCategory.trim().slice(0, 100)
      : String(existing.target_category || '');
  const targetProvince =
    typeof targeting.targetProvince === 'string'
      ? targeting.targetProvince.trim().slice(0, 100)
      : String(existing.target_province || '');
  const targetCity =
    typeof targeting.targetCity === 'string'
      ? targeting.targetCity.trim().slice(0, 100)
      : String(existing.target_city || '');
  const targetStoreIdsJson =
    targeting.targetStoreIds !== undefined
      ? JSON.stringify(parseTargetStoreIdsJson(targeting.targetStoreIds))
      : String(existing.target_store_ids || '[]');

  db.prepare(
    `UPDATE ad_videos
     SET brand_name = ?, target_category = ?, target_province = ?, target_city = ?, target_store_ids = ?,
         updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(brandName, targetCategory, targetProvince, targetCity, targetStoreIdsJson, existing.id);

  const updated = db.prepare(`SELECT * FROM ad_videos WHERE id = ?`).get(existing.id);
  return mapAdVideo(updated);
}

export function deleteAdVideoSlot(
  _ownerType: 'developer',
  _storeId: number | null,
  slotNumber: number
): boolean {
  const existing = db
    .prepare(`SELECT id, file_name FROM ad_videos WHERE owner_type = 'developer' AND slot_number = ?`)
    .get(slotNumber) as { id: number; file_name: string } | undefined;

  if (!existing) return false;
  removeVideoFileSilently(existing.file_name);
  db.prepare(`DELETE FROM ad_videos WHERE id = ?`).run(existing.id);
  return true;
}

export function getHomeAdVideos(storeId: number | null): HomeAdsPayload {
  const store = storeId && Number.isInteger(storeId) ? getStoreById(storeId) : null;
  const allDevVideos = listAdVideos('developer', null);
  const allDevBanners = listAdBanners('developer', null);

  let chosenVideos = allDevVideos.filter((v) => doesDeveloperAdMatchStore(v, store));
  let chosenBanners = allDevBanners.filter((b) => doesDeveloperAdMatchStore(b, store));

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

  const mid = Math.ceil(chosenVideos.length / 2);
  const topVideos = chosenVideos.length <= 1 ? chosenVideos : chosenVideos.slice(0, mid);
  const bottomVideos = chosenVideos.length <= 1 ? [] : chosenVideos.slice(mid);

  return {
    hasAds: true,
    hasVideoAds: chosenVideos.length > 0,
    hasBannerAds: chosenBanners.length > 0,
    adSource: 'developer',
    topVideos,
    bottomVideos,
    banners: chosenBanners,
  };
}

// --- STORE-SCOPED PRODUCT QUERIES & EXCEL BULK IMPORT ---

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
    store_id: row.store_id,
    categorySlug: String(row.category_slug || '').trim().toLowerCase() as CategorySlug,
    name: row.name,
    brand: row.brand || 'Umum',
    variant: row.variant || '',
    sizeVolume: row.size_volume || '',
    barcode: row.barcode || '',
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
    ps.usage_instructions, ps.age_recommendation, ps.verified_source,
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
  categoryName?: string;
  categorySubtitle?: string;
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
  frontPackagingUrl: string;
  backPackagingUrl: string;
  originalPrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  storePrice: number;
  stockQty: number;
}

const STORE_CATEGORY_SLUG_REGEX = /^[a-z0-9_-]{1,64}$/;

function resolveAndValidateStoreCategorySlug(rawSlug?: string, rawName?: string): string {
  const fromSlug = String(rawSlug || '').trim().toLowerCase();
  if (fromSlug && STORE_CATEGORY_SLUG_REGEX.test(fromSlug)) {
    return fromSlug;
  }
  const fromName = slugifyStoreCategoryName(String(rawName || ''));
  if (fromName && STORE_CATEGORY_SLUG_REGEX.test(fromName)) {
    return fromName;
  }
  throw new Error('Kategori produk wajib diisi dengan huruf atau angka yang valid.');
}

function ensureStoreCategoryRow(
  storeId: number,
  rawSlug: string,
  rawName?: string,
  rawSubtitle?: string
): { slug: string; name: string; subtitle: string } {
  const slug = resolveAndValidateStoreCategorySlug(rawSlug, rawName);
  const existing = db
    .prepare(`SELECT slug, name, subtitle FROM store_categories WHERE store_id = ? AND slug = ?`)
    .get(storeId, slug) as { slug: string; name: string; subtitle: string } | undefined;
  if (existing) {
    return existing;
  }
  const cleanName = String(rawName || '').trim().slice(0, 80) || resolveCategoryName(slug) || slug;
  const cleanSubtitle = String(rawSubtitle || '').trim().slice(0, 200);
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO store_categories (store_id, slug, name, subtitle, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(storeId, slug, cleanName, cleanSubtitle, nowIso, nowIso);
  return { slug, name: cleanName, subtitle: cleanSubtitle };
}

export function listStoreCategories(
  storeId: number,
  onlyAvailableStock = false
): StoreCategoryRecord[] {
  const savedRows = db
    .prepare(
      `SELECT store_id, slug, name, subtitle, created_at, updated_at
       FROM store_categories
       WHERE store_id = ?`
    )
    .all(storeId) as Array<{
    store_id: number;
    slug: string;
    name: string;
    subtitle: string;
    created_at: string;
    updated_at: string;
  }>;

  const productStatsRows = db
    .prepare(
      `SELECT LOWER(TRIM(p.category_slug)) as slug,
              COUNT(*) as product_count,
              SUM(CASE WHEN COALESCE(si.stock_qty, 0) > 0 THEN 1 ELSE 0 END) as available_count
       FROM products p
       LEFT JOIN store_inventory si ON si.product_id = p.id
       WHERE p.store_id = ? AND p.is_active = 1 AND TRIM(p.category_slug) != ''
       GROUP BY LOWER(TRIM(p.category_slug))`
    )
    .all(storeId) as Array<{
    slug: string;
    product_count: number;
    available_count: number;
  }>;

  const statsMap = new Map<string, { productCount: number; availableCount: number }>();
  for (const row of productStatsRows) {
    const slug = String(row.slug || '').trim().toLowerCase();
    if (!slug) continue;
    statsMap.set(slug, {
      productCount: Number(row.product_count) || 0,
      availableCount: Number(row.available_count) || 0,
    });
  }

  const bySlug = new Map<string, StoreCategoryRecord>();
  for (const row of savedRows) {
    const slug = String(row.slug || '').trim().toLowerCase();
    if (!slug) continue;
    const stats = statsMap.get(slug) || { productCount: 0, availableCount: 0 };
    bySlug.set(slug, {
      store_id: storeId,
      slug,
      name: String(row.name || '').trim() || resolveCategoryName(slug) || slug,
      subtitle: String(row.subtitle || '').trim(),
      productCount: stats.productCount,
      availableCount: stats.availableCount,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  // Backward-compatible discovery for existing products created before store_categories existed
  for (const [slug, stats] of statsMap.entries()) {
    if (!bySlug.has(slug)) {
      bySlug.set(slug, {
        store_id: storeId,
        slug,
        name: resolveCategoryName(slug) || slug,
        subtitle: '',
        productCount: stats.productCount,
        availableCount: stats.availableCount,
      });
    }
  }

  let list = Array.from(bySlug.values());
  if (onlyAvailableStock) {
    list = list.filter((c) => c.availableCount > 0);
  }
  list.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  return list;
}

export function upsertStoreCategory(
  storeId: number,
  input: { slug?: string; name: string; subtitle?: string }
): StoreCategoryRecord {
  const cleanName = String(input.name || '').trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }
  const slug = resolveAndValidateStoreCategorySlug(input.slug, cleanName);
  const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO store_categories (store_id, slug, name, subtitle, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(store_id, slug) DO UPDATE SET
       name = excluded.name,
       subtitle = excluded.subtitle,
       updated_at = excluded.updated_at`
  ).run(storeId, slug, cleanName, cleanSubtitle, nowIso, nowIso);

  const all = listStoreCategories(storeId, false);
  return (
    all.find((c) => c.slug === slug) || {
      store_id: storeId,
      slug,
      name: cleanName,
      subtitle: cleanSubtitle,
      productCount: 0,
      availableCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
  );
}

export function updateStoreCategory(
  storeId: number,
  currentSlugInput: string,
  input: { name: string; subtitle?: string }
): { category: StoreCategoryRecord; oldSlug: string; newSlug: string } {
  const oldSlug = String(currentSlugInput || '').trim().toLowerCase();
  if (!oldSlug || !STORE_CATEGORY_SLUG_REGEX.test(oldSlug)) {
    throw new Error('Kategori yang akan diubah tidak valid.');
  }
  const cleanName = String(input.name || '').trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Nama kategori wajib diisi.');
  }
  const newSlug = slugifyStoreCategoryName(cleanName);
  if (!newSlug || !STORE_CATEGORY_SLUG_REGEX.test(newSlug)) {
    throw new Error('Nama kategori harus mengandung huruf atau angka.');
  }
  const cleanSubtitle = String(input.subtitle || '').trim().slice(0, 200);
  const nowIso = new Date().toISOString();

  const existingOld = db
    .prepare(`SELECT slug, created_at FROM store_categories WHERE store_id = ? AND slug = ?`)
    .get(storeId, oldSlug) as { slug: string; created_at: string } | undefined;
  const oldProductRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM products WHERE store_id = ? AND is_active = 1 AND LOWER(TRIM(category_slug)) = ?`
    )
    .get(storeId, oldSlug) as { cnt: number };

  if (!existingOld && Number(oldProductRow?.cnt || 0) === 0) {
    throw new Error('Kategori tidak ditemukan di toko ini.');
  }

  if (newSlug !== oldSlug) {
    const conflictCat = db
      .prepare(`SELECT 1 as ok FROM store_categories WHERE store_id = ? AND slug = ?`)
      .get(storeId, newSlug);
    const conflictProd = db
      .prepare(
        `SELECT 1 as ok FROM products WHERE store_id = ? AND is_active = 1 AND LOWER(TRIM(category_slug)) = ? LIMIT 1`
      )
      .get(storeId, newSlug);
    if (conflictCat || conflictProd) {
      throw new Error(`Kategori "${cleanName}" sudah ada di toko ini.`);
    }
  }

  const tx = db.transaction(() => {
    const createdAt = existingOld?.created_at || nowIso;
    if (newSlug === oldSlug) {
      db.prepare(
        `INSERT INTO store_categories (store_id, slug, name, subtitle, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(store_id, slug) DO UPDATE SET
           name = excluded.name,
           subtitle = excluded.subtitle,
           updated_at = excluded.updated_at`
      ).run(storeId, newSlug, cleanName, cleanSubtitle, createdAt, nowIso);
    } else {
      db.prepare(
        `INSERT INTO store_categories (store_id, slug, name, subtitle, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(storeId, newSlug, cleanName, cleanSubtitle, createdAt, nowIso);
      db.prepare(
        `UPDATE products
         SET category_slug = ?, updated_at = datetime('now', 'localtime')
         WHERE store_id = ? AND LOWER(TRIM(category_slug)) = ?`
      ).run(newSlug, storeId, oldSlug);
      db.prepare(`DELETE FROM store_categories WHERE store_id = ? AND slug = ?`).run(
        storeId,
        oldSlug
      );
    }
  });

  tx();
  const updated =
    listStoreCategories(storeId, false).find((c) => c.slug === newSlug) || {
      store_id: storeId,
      slug: newSlug,
      name: cleanName,
      subtitle: cleanSubtitle,
      productCount: Number(oldProductRow?.cnt || 0),
      availableCount: 0,
      createdAt: existingOld?.created_at || nowIso,
      updatedAt: nowIso,
    };

  return { category: updated, oldSlug, newSlug };
}

export function deleteStoreCategory(
  storeId: number,
  slugInput: string,
  options?: {
    reassignToSlug?: string;
    reassignToName?: string;
    reassignToSubtitle?: string;
  }
): {
  deletedSlug: string;
  reassignedToSlug?: string;
  reassignedCount: number;
  targetCategory?: StoreCategoryRecord;
} {
  const targetSlug = String(slugInput || '').trim().toLowerCase();
  if (!targetSlug || !STORE_CATEGORY_SLUG_REGEX.test(targetSlug)) {
    throw new Error('Slug kategori tidak valid.');
  }

  const activeCountRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM products WHERE store_id = ? AND is_active = 1 AND LOWER(TRIM(category_slug)) = ?`
    )
    .get(storeId, targetSlug) as { cnt: number };
  const productCount = Number(activeCountRow?.cnt || 0);

  let destSlug = '';
  let destName = String(options?.reassignToName || '').trim().slice(0, 80);
  const destSubtitle = String(options?.reassignToSubtitle || '').trim().slice(0, 200);

  if (productCount > 0) {
    if (options?.reassignToSlug?.trim()) {
      destSlug = options.reassignToSlug.trim().toLowerCase();
    } else if (destName) {
      destSlug = slugifyStoreCategoryName(destName);
    }
    if (!destSlug || !STORE_CATEGORY_SLUG_REGEX.test(destSlug)) {
      throw new Error(
        `Kategori ini masih memiliki ${productCount} produk. Pilih atau tulis kategori tujuan sebelum menghapus.`
      );
    }
    if (destSlug === targetSlug) {
      throw new Error('Kategori tujuan pemindahan produk harus berbeda dari kategori yang dihapus.');
    }
  }

  const tx = db.transaction(() => {
    if (productCount > 0 && destSlug) {
      ensureStoreCategoryRow(storeId, destSlug, destName || undefined, destSubtitle);
      db.prepare(
        `UPDATE products
         SET category_slug = ?, updated_at = datetime('now', 'localtime')
         WHERE store_id = ? AND LOWER(TRIM(category_slug)) = ?`
      ).run(destSlug, storeId, targetSlug);
    }
    db.prepare(`DELETE FROM store_categories WHERE store_id = ? AND slug = ?`).run(
      storeId,
      targetSlug
    );
  });

  tx();

  const targetCategory = destSlug
    ? listStoreCategories(storeId, false).find((c) => c.slug === destSlug)
    : undefined;

  return {
    deletedSlug: targetSlug,
    reassignedToSlug: destSlug || undefined,
    reassignedCount: productCount,
    targetCategory,
  };
}

export function createProduct(input: ProductUpsertInput): ProductRecord {
  const categorySlug = resolveAndValidateStoreCategorySlug(input.categorySlug, input.categoryName);
  const pricing = computeDiscountedPricing({
    originalPrice: input.originalPrice,
    discountType: input.discountType,
    discountValue: input.discountValue,
    storePriceFallback: input.storePrice,
  });

  const runCreate = db.transaction(() => {
    ensureStoreCategoryRow(
      input.storeId,
      categorySlug,
      input.categoryName,
      input.categorySubtitle
    );
    const info = db
      .prepare(
        `INSERT INTO products (store_id, category_slug, name, brand, variant, size_volume, barcode, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        input.storeId,
        categorySlug,
        input.name,
        input.brand || 'Umum',
        input.variant,
        input.sizeVolume,
        input.barcode
      );
    const productId = Number(info.lastInsertRowid);

    db.prepare(
      `INSERT INTO product_specs (
        product_id, description, composition, specifications, benefits,
        usage_instructions, age_recommendation, verified_source, ai_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(
      productId,
      input.description,
      input.composition,
      input.specifications,
      input.benefits,
      input.usageInstructions,
      input.ageRecommendation,
      input.verifiedSource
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

export function bulkUpsertProducts(
  storeId: number,
  rows: Array<Pick<ExcelProductRow, 'name' | 'barcode' | 'price'>>,
  options?: {
    categorySlug?: string;
    categoryName?: string;
    categorySubtitle?: string;
    brand?: string;
  }
): ProductRecord[] {
  const cleanRows = rows.filter(
    (r) => String(r.name || '').trim() && Number.isFinite(Number(r.price)) && Number(r.price) >= 0
  );
  if (cleanRows.length === 0) return [];

  const categorySlug = resolveAndValidateStoreCategorySlug(
    options?.categorySlug,
    options?.categoryName
  );
  const cleanBrand = String(options?.brand || 'Umum').trim().slice(0, 100) || 'Umum';

  const createdOrUpdatedIds: number[] = [];
  const findByBarcode = db.prepare(
    `SELECT id FROM products WHERE store_id = ? AND TRIM(barcode) != '' AND LOWER(TRIM(barcode)) = ? LIMIT 1`
  );
  const findByName = db.prepare(
    `SELECT id FROM products WHERE store_id = ? AND LOWER(TRIM(name)) = ? LIMIT 1`
  );

  const tx = db.transaction(() => {
    ensureStoreCategoryRow(
      storeId,
      categorySlug,
      options?.categoryName,
      options?.categorySubtitle
    );
    for (const row of cleanRows) {
      const cleanName = String(row.name).trim().slice(0, 160);
      const cleanBarcode = String(row.barcode || '').trim().slice(0, 64);
      const price = Math.max(0, Math.round(Number(row.price) || 0));

      const existing =
        (cleanBarcode
          ? (findByBarcode.get(storeId, cleanBarcode.toLowerCase()) as { id: number } | undefined)
          : undefined) ||
        (findByName.get(storeId, cleanName.toLowerCase()) as { id: number } | undefined);

      if (existing) {
        db.prepare(
          `UPDATE products SET category_slug = ?, name = ?, barcode = ?, is_active = 1, updated_at = datetime('now', 'localtime')
           WHERE id = ? AND store_id = ?`
        ).run(categorySlug, cleanName, cleanBarcode, existing.id, storeId);
        db.prepare(
          `UPDATE store_inventory SET original_price = ?, discount_type = 'none', discount_value = 0, store_price = ?,
           stock_qty = CASE WHEN stock_qty <= 0 THEN 100 ELSE stock_qty END,
           updated_at = datetime('now', 'localtime')
           WHERE product_id = ?`
        ).run(price, price, existing.id);
        createdOrUpdatedIds.push(existing.id);
      } else {
        const info = db
          .prepare(
            `INSERT INTO products (store_id, category_slug, name, brand, variant, size_volume, barcode, is_active)
             VALUES (?, ?, ?, ?, '', '', ?, 1)`
          )
          .run(storeId, categorySlug, cleanName, cleanBrand, cleanBarcode);
        const productId = Number(info.lastInsertRowid);
        db.prepare(`INSERT INTO product_specs (product_id) VALUES (?)`).run(productId);
        db.prepare(`INSERT INTO product_photos (product_id) VALUES (?)`).run(productId);
        db.prepare(
          `INSERT INTO store_inventory (product_id, original_price, discount_type, discount_value, store_price, stock_qty)
           VALUES (?, ?, 'none', 0, ?, 100)`
        ).run(productId, price, price);
        createdOrUpdatedIds.push(productId);
      }
    }
  });

  tx();
  return getProductsByIds(storeId, createdOrUpdatedIds);
}

export function updateProduct(id: number, input: ProductUpsertInput): ProductRecord | null {
  const existing = getProductById(input.storeId, id);
  if (!existing) return null;

  const categorySlug = resolveAndValidateStoreCategorySlug(input.categorySlug, input.categoryName);
  const pricing = computeDiscountedPricing({
    originalPrice: input.originalPrice,
    discountType: input.discountType,
    discountValue: input.discountValue,
    storePriceFallback: input.storePrice,
  });

  const runUpdate = db.transaction(() => {
    ensureStoreCategoryRow(
      input.storeId,
      categorySlug,
      input.categoryName,
      input.categorySubtitle
    );
    db.prepare(
      `UPDATE products
       SET category_slug = ?, name = ?, brand = ?, variant = ?, size_volume = ?, barcode = ?,
           updated_at = datetime('now', 'localtime')
       WHERE id = ? AND store_id = ?`
    ).run(
      categorySlug,
      input.name,
      input.brand || 'Umum',
      input.variant,
      input.sizeVolume,
      input.barcode,
      id,
      input.storeId
    );

    db.prepare(
      `UPDATE product_specs
       SET description = ?, composition = ?, specifications = ?, benefits = ?,
           usage_instructions = ?, age_recommendation = ?, verified_source = ?,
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
    }))
    .sort((a, b) => b.viewCount - a.viewCount);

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

  let activeOrdersCount = 0;
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    activeOrdersCount += 1;
    if (order.isPriorityOrder) {
      totalPriorityOrders += 1;
    }
    for (const item of order.items) {
      if (item.prepStatus === 'empty') continue;
      const brandLabel = (item.brand || '').trim() || 'Tanpa Merek';
      const brandKey = brandLabel.toLowerCase();
      const qty = Math.max(0, Number(item.quantity) || 0);
      const lineRev = Math.max(0, Number(item.lineTotal) ?? qty * (Number(item.unitPrice) || 0));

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
      totalTransactions: activeOrdersCount,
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
  display_order_number?: string;
  order_sequence?: number;
  order_date_key?: string;
  session_id: string;
  customer_name: string;
  whatsapp_number: string;
  note: string;
  subtotal_amount: number;
  original_subtotal_amount?: number;
  priority_fee: number;
  service_fee?: number;
  developer_fee_share?: number;
  store_fee_share?: number;
  total_amount: number;
  is_priority_order: number;
  status: string;
  printed_at: string | null;
  printer_name: string;
  assigned_sprinter_id?: string | null;
  assigned_sprinter_user_id?: string | null;
  assigned_sprinter_name?: string | null;
  claimed_at?: string | null;
  preparing_started_at?: string | null;
  ready_at?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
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

const SALES_ORDER_SELECT_COLS = `id, store_id, receipt_number, display_order_number, order_sequence, order_date_key, session_id, customer_name, whatsapp_number, note,
  subtotal_amount, original_subtotal_amount, priority_fee, service_fee, developer_fee_share, store_fee_share, total_amount, is_priority_order, status, printed_at,
  printer_name, assigned_sprinter_id, assigned_sprinter_user_id, assigned_sprinter_name,
  claimed_at, preparing_started_at, ready_at, cancelled_at, cancel_reason,
  payment_method, payment_status, payment_channel, payment_reference,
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

function normalizeOrderStatus(raw: unknown): OrderStatus {
  if (
    raw === 'preparing' ||
    raw === 'ready_for_pickup' ||
    raw === 'printed' ||
    raw === 'cancelled'
  ) {
    return raw;
  }
  return 'incoming';
}

function normalizeItemPrepStatus(raw: unknown): OrderItemPrepStatus {
  if (raw === 'ready' || raw === 'empty') return raw;
  return 'pending';
}

function hydrateSalesOrders(orderRows: RawSalesOrderRow[]): SalesOrderRecord[] {
  if (orderRows.length === 0) return [];

  const itemStmt = db.prepare(
    `SELECT product_id, product_name, brand, variant, category_slug, quantity, unit_price, line_total,
            prep_status, checked, original_line_total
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
        prep_status?: string;
        checked?: number;
        original_line_total?: number;
      }>
    ).map((it) => {
      const prepStatus = normalizeItemPrepStatus(it.prep_status);
      const isChecked = Boolean(it.checked) || prepStatus === 'ready';
      const origLine =
        typeof it.original_line_total === 'number' && it.original_line_total > 0
          ? it.original_line_total
          : Math.max(0, it.unit_price * it.quantity);
      return {
        productId: it.product_id,
        productName: it.product_name,
        brand: it.brand,
        variant: it.variant || '',
        categorySlug: it.category_slug,
        quantity: it.quantity,
        unitPrice: it.unit_price,
        lineTotal: prepStatus === 'empty' ? 0 : it.line_total,
        prepStatus,
        checked: isChecked,
        originalLineTotal: origLine,
      };
    });

    const isoCreated = row.created_at.includes('T')
      ? row.created_at
      : row.created_at.replace(' ', 'T');

    const paymentMethod = normalizePaymentMethod(row.payment_method);
    const paymentStatus = normalizePaymentStatus(row.payment_status, paymentMethod);
    const originalSubtotal =
      typeof row.original_subtotal_amount === 'number' && row.original_subtotal_amount > 0
        ? row.original_subtotal_amount
        : row.subtotal_amount;

    const resolvedOrderSeq =
      typeof row.order_sequence === 'number' && row.order_sequence > 0
        ? row.order_sequence
        : parseDailyOrderKey(row.receipt_number)?.sequence || undefined;
    const resolvedOrderDateKey =
      (row.order_date_key || '').trim() ||
      parseDailyOrderKey(row.receipt_number)?.dateKey ||
      undefined;
    const resolvedDisplayOrderNumber = (row.display_order_number || '').trim() || undefined;

    return {
      id: row.id,
      storeId: row.store_id,
      store_id: row.store_id,
      receiptNumber: row.receipt_number,
      ...(resolvedDisplayOrderNumber ? { displayOrderNumber: resolvedDisplayOrderNumber } : {}),
      ...(resolvedOrderSeq ? { orderSequence: resolvedOrderSeq } : {}),
      ...(resolvedOrderDateKey ? { orderDateKey: resolvedOrderDateKey } : {}),
      sessionId: row.session_id,
      customerName: row.customer_name,
      whatsappNumber: row.whatsapp_number,
      note: row.note || '',
      subtotalAmount: row.subtotal_amount,
      originalSubtotalAmount: originalSubtotal,
      priorityFee: row.priority_fee,
      serviceFee:
        typeof row.service_fee === 'number'
          ? row.service_fee
          : row.priority_fee > 0
            ? row.priority_fee
            : DEFAULT_SERVICE_FEE_TOTAL,
      developerFeeShare:
        typeof row.developer_fee_share === 'number'
          ? row.developer_fee_share
          : DEFAULT_DEVELOPER_FEE_SHARE,
      storeFeeShare:
        typeof row.store_fee_share === 'number'
          ? row.store_fee_share
          : DEFAULT_STORE_FEE_SHARE,
      totalAmount: row.total_amount,
      isPriorityOrder: Boolean(row.is_priority_order),
      status: normalizeOrderStatus(row.status),
      printedAt: row.printed_at || null,
      printerName: row.printer_name || '',
      assignedSprinterId: row.assigned_sprinter_id || undefined,
      assignedSprinterUserId: row.assigned_sprinter_user_id || undefined,
      assignedSprinterName: row.assigned_sprinter_name || undefined,
      claimedAt: row.claimed_at || null,
      preparingStartedAt: row.preparing_started_at || null,
      readyAt: row.ready_at || null,
      cancelledAt: row.cancelled_at || null,
      cancelReason: row.cancel_reason || undefined,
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

function getStoreMaxDailySequence(storeId: number, dateKey: string): number {
  const counterRow = db
    .prepare(`SELECT last_seq FROM store_daily_order_counters WHERE store_id = ? AND date_key = ?`)
    .get(storeId, dateKey) as { last_seq?: number } | undefined;
  const orderRow = db
    .prepare(
      `SELECT MAX(order_sequence) as max_seq FROM sales_orders WHERE store_id = ? AND order_date_key = ?`
    )
    .get(storeId, dateKey) as { max_seq?: number } | undefined;
  const fromCounter = Math.max(0, Math.floor(Number(counterRow?.last_seq) || 0));
  const fromOrders = Math.max(0, Math.floor(Number(orderRow?.max_seq) || 0));
  return Math.max(fromCounter, fromOrders);
}

export function peekNextStoreOrderNumber(
  storeId: number,
  storeName?: string,
  dateKeyOverride?: string
): AllocatedOrderNumber {
  const dateKey =
    dateKeyOverride && /^\d{8}$/.test(dateKeyOverride) ? dateKeyOverride : getWibDateKey();
  const resolvedStoreName = (storeName || getStoreById(storeId)?.name || 'Toko').trim() || 'Toko';
  const nextSeq = getStoreMaxDailySequence(storeId, dateKey) + 1;
  return buildAllocatedOrderNumber(storeId, resolvedStoreName, nextSeq, dateKey);
}

export function allocateNextStoreOrderNumber(
  storeId: number,
  storeName?: string,
  dateKeyOverride?: string
): AllocatedOrderNumber {
  const dateKey =
    dateKeyOverride && /^\d{8}$/.test(dateKeyOverride) ? dateKeyOverride : getWibDateKey();
  const resolvedStoreName = (storeName || getStoreById(storeId)?.name || 'Toko').trim() || 'Toko';
  let allocatedSeq = 1;
  const tx = db.transaction(() => {
    const currentMax = getStoreMaxDailySequence(storeId, dateKey);
    allocatedSeq = currentMax + 1;
    db.prepare(
      `INSERT INTO store_daily_order_counters (store_id, date_key, last_seq, updated_at)
       VALUES (?, ?, ?, datetime('now', 'localtime'))
       ON CONFLICT(store_id, date_key) DO UPDATE SET
         last_seq = MAX(last_seq, excluded.last_seq),
         updated_at = datetime('now', 'localtime')`
    ).run(storeId, dateKey, allocatedSeq);
  });
  tx();
  return buildAllocatedOrderNumber(storeId, resolvedStoreName, allocatedSeq, dateKey);
}

export function recordStoreSale(input: {
  storeId: number;
  receiptNumber?: string;
  displayOrderNumber?: string;
  orderSequence?: number;
  orderDateKey?: string;
  sessionId?: string;
  customerName?: string;
  whatsappNumber?: string;
  note?: string;
  subtotalAmount: number;
  originalSubtotalAmount?: number;
  priorityFee: number;
  serviceFee?: number;
  developerFeeShare?: number;
  storeFeeShare?: number;
  totalAmount: number;
  isPriorityOrder: boolean;
  status?: OrderStatus;
  printedAt?: string | null;
  printerName?: string;
  assignedSprinterId?: string;
  assignedSprinterUserId?: string;
  assignedSprinterName?: string;
  claimedAt?: string | null;
  preparingStartedAt?: string | null;
  readyAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string;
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
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Data transaksi dan item belanja wajib lengkap.');
  }

  let receiptNumber = String(input.receiptNumber || '').trim();
  let orderSequence = Math.max(0, Math.floor(Number(input.orderSequence) || 0));
  let orderDateKey = String(input.orderDateKey || '').trim();
  let displayOrderNumber = String(input.displayOrderNumber || '').trim().slice(0, 140);

  if (!receiptNumber) {
    const allocated = allocateNextStoreOrderNumber(input.storeId);
    receiptNumber = allocated.receiptNumber;
    displayOrderNumber = allocated.displayOrderNumber;
    orderSequence = allocated.orderSequence;
    orderDateKey = allocated.orderDateKey;
  } else {
    const parsed = parseDailyOrderKey(receiptNumber);
    if (parsed) {
      if (!orderSequence) orderSequence = parsed.sequence;
      if (!orderDateKey) orderDateKey = parsed.dateKey;
    }
    if (!displayOrderNumber && orderSequence > 0) {
      const st = getStoreById(input.storeId);
      if (st?.name) {
        displayOrderNumber = formatStoreDisplayOrderNumber(st.name, orderSequence);
      }
    }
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

  const status: OrderStatus = normalizeOrderStatus(input.status);
  const printedAt =
    status === 'printed'
      ? typeof input.printedAt === 'string' && input.printedAt.trim()
        ? new Date(input.printedAt).toISOString()
        : new Date().toISOString()
      : null;
  const printerName = status === 'printed' ? String(input.printerName || '').trim().slice(0, 120) : '';

  const paymentMethod = normalizePaymentMethod(input.paymentMethod);
  let paymentStatus = normalizePaymentStatus(input.paymentStatus, paymentMethod);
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

  const activeFeeCfg = getServiceFeeConfig();
  const feeBreakdown = resolveOrderServiceFeeBreakdown(
    {
      serviceFee: input.serviceFee,
      developerFeeShare: input.developerFeeShare,
      storeFeeShare: input.storeFeeShare,
      priorityFee: input.priorityFee,
    },
    activeFeeCfg
  );

  const cleanSubtotal = Math.max(0, Math.round(Number(input.subtotalAmount) || 0));
  const cleanOriginalSubtotal = Math.max(
    cleanSubtotal,
    Math.round(Number(input.originalSubtotalAmount) || cleanSubtotal)
  );

  let createdOrderId = 0;
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO sales_orders (
           store_id, receipt_number, display_order_number, order_sequence, order_date_key,
           session_id, customer_name, whatsapp_number, note,
           subtotal_amount, original_subtotal_amount, priority_fee, service_fee, developer_fee_share, store_fee_share,
           total_amount, is_priority_order,
           status, printed_at, printer_name,
           assigned_sprinter_id, assigned_sprinter_user_id, assigned_sprinter_name,
           claimed_at, preparing_started_at, ready_at, cancelled_at, cancel_reason,
           payment_method, payment_status, payment_channel, payment_reference,
           payment_target_summary, qris_payload, payment_verified_source,
           payment_commit_hash, payment_verification_proof, paid_at, payment_updated_at,
           payment_expires_at, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.storeId,
        receiptNumber,
        displayOrderNumber,
        orderSequence,
        orderDateKey,
        (input.sessionId || '').trim(),
        (input.customerName || '').trim(),
        (input.whatsappNumber || '').trim(),
        (input.note || '').trim().slice(0, 300),
        cleanSubtotal,
        cleanOriginalSubtotal,
        feeBreakdown.serviceFee,
        feeBreakdown.serviceFee,
        feeBreakdown.developerShare,
        feeBreakdown.storeShare,
        Math.max(0, Math.round(Number(input.totalAmount) || 0)),
        input.isPriorityOrder ? 1 : 0,
        status,
        printedAt,
        printerName,
        (input.assignedSprinterId || '').trim(),
        (input.assignedSprinterUserId || '').trim(),
        (input.assignedSprinterName || '').trim(),
        input.claimedAt || null,
        input.preparingStartedAt || null,
        input.readyAt || null,
        input.cancelledAt || null,
        (input.cancelReason || '').trim().slice(0, 300),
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

    if (orderSequence > 0 && /^\d{8}$/.test(orderDateKey)) {
      db.prepare(
        `INSERT INTO store_daily_order_counters (store_id, date_key, last_seq, updated_at)
         VALUES (?, ?, ?, datetime('now', 'localtime'))
         ON CONFLICT(store_id, date_key) DO UPDATE SET
           last_seq = MAX(last_seq, excluded.last_seq),
           updated_at = datetime('now', 'localtime')`
      ).run(input.storeId, orderDateKey, orderSequence);
    }

    createdOrderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO sales_order_items (
         order_id, store_id, product_id, product_name, brand, variant, category_slug,
         quantity, unit_price, line_total, prep_status, checked, original_line_total, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const decrementStock = db.prepare(
      `UPDATE store_inventory
       SET stock_qty = MAX(0, stock_qty - ?),
           updated_at = datetime('now', 'localtime')
       WHERE product_id = ?
         AND EXISTS (SELECT 1 FROM products WHERE id = ? AND store_id = ?)`
    );

    let totalUnits = 0;
    for (const item of input.items) {
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
      const unitPrice = Math.max(0, Math.round(Number(item.unitPrice) || 0));
      const prepStatus = normalizeItemPrepStatus(item.prepStatus);
      const checkedVal = item.checked === true || prepStatus === 'ready' ? 1 : 0;
      const rawLineTotal = Math.max(0, Math.round(Number(item.lineTotal) ?? qty * unitPrice));
      const origLineTotal = Math.max(
        rawLineTotal,
        Math.round(Number(item.originalLineTotal) || qty * unitPrice)
      );
      const effectiveLineTotal = prepStatus === 'empty' ? 0 : rawLineTotal;
      const productIdNum = Number(item.productId) || 0;
      totalUnits += qty;
      insertItem.run(
        createdOrderId,
        input.storeId,
        productIdNum,
        (item.productName || 'Produk').trim(),
        (item.brand || 'Umum').trim() || 'Umum',
        String(item.variant || '').trim().slice(0, 120),
        String(item.categorySlug || '').trim(),
        qty,
        unitPrice,
        effectiveLineTotal,
        prepStatus,
        checkedVal,
        origLineTotal,
        normalizedCreatedAt
      );
      if (status !== 'cancelled' && prepStatus !== 'empty' && productIdNum > 0) {
        decrementStock.run(qty, productIdNum, productIdNum, input.storeId);
      }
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
       WHERE store_id = ? AND status != 'cancelled' AND ${clause}
       ORDER BY created_at DESC, id DESC`
    )
    .all(storeId, ...params) as RawSalesOrderRow[];

  return hydrateSalesOrders(orderRows);
}

export function getStoreOrderByReceipt(
  storeId: number,
  receiptNumber: string
): SalesOrderRecord | null {
  const clean = receiptNumber.trim();
  if (!clean) return null;
  const row = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders
       WHERE store_id = ? AND receipt_number = ?`
    )
    .get(storeId, clean) as RawSalesOrderRow | undefined;
  return row ? hydrateSalesOrders([row])[0] || null : null;
}

export function listConsumerOrders(
  storeId: number | undefined,
  filters: { sessionId?: string; whatsappNumber?: string; receiptNumbers?: string[] }
): SalesOrderRecord[] {
  const cleanSession = String(filters.sessionId || '').trim();
  const cleanPhone = String(filters.whatsappNumber || '').replace(/[^\d+]/g, '').trim();
  const receiptList = Array.isArray(filters.receiptNumbers)
    ? filters.receiptNumbers.map((r) => String(r || '').trim()).filter(Boolean).slice(0, 25)
    : [];

  if (!cleanSession && !cleanPhone && receiptList.length === 0) {
    return [];
  }

  const conditions: string[] = [];
  const params: SQLInputValue[] = [];
  if (storeId && Number.isInteger(storeId) && storeId > 0) {
    conditions.push(`store_id = ?`);
    params.push(storeId);
  }

  const matchOrs: string[] = [];
  if (cleanSession) {
    matchOrs.push(`session_id = ?`);
    params.push(cleanSession);
  }
  if (cleanPhone) {
    matchOrs.push(`REPLACE(REPLACE(whatsapp_number, ' ', ''), '-', '') LIKE ?`);
    params.push(`%${cleanPhone.slice(-8)}%`);
  }
  if (receiptList.length > 0) {
    matchOrs.push(`receipt_number IN (${receiptList.map(() => '?').join(',')})`);
    params.push(...receiptList);
  }

  conditions.push(`(${matchOrs.join(' OR ')})`);
  const rows = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC, id DESC
       LIMIT 30`
    )
    .all(...params) as RawSalesOrderRow[];
  return hydrateSalesOrders(rows);
}

function isSprinterHolderCompatible(params: {
  holderId?: string | null;
  holderUserId?: string | null;
  holderName?: string | null;
  sprinterId?: string;
  sprinterUserId?: string;
  storeId: number;
  storeUserId?: string;
  allowTakeover?: boolean;
}): boolean {
  if (params.allowTakeover) return true;
  const hId = String(params.holderId || '').trim();
  const hUid = String(params.holderUserId || '').trim().toLowerCase();
  const hName = String(params.holderName || '').trim().toLowerCase();
  if (!hId && !hUid) return true;

  const sId = String(params.sprinterId || '').trim();
  const sUid = String(params.sprinterUserId || '').trim().toLowerCase();
  const storeUid = String(params.storeUserId || '').trim().toLowerCase();

  if (sId && hId === sId) return true;
  if (sId && sUid && hId === `sprinter-${params.storeId}` && sUid === storeUid) return true;
  if (sUid && (hId === `usr_${sUid}` || hId === sUid || hUid === sUid || hName === sUid)) {
    return true;
  }
  if (
    hId === `sprinter-${params.storeId}` ||
    (storeUid && (hId === `usr_${storeUid}` || hId === storeUid || hUid === storeUid || hName === storeUid))
  ) {
    return true;
  }
  return false;
}

export function claimStoreOrderForSprinter(
  storeId: number,
  receiptNumber: string,
  sprinter: { id: string; userId: string; name: string },
  options?: { takeover?: boolean; storeUserId?: string }
): { ok: boolean; conflict?: boolean; holderName?: string; order?: SalesOrderRecord; error?: string } {
  const cleanReceipt = receiptNumber.trim();
  if (!cleanReceipt) {
    return { ok: false, error: 'Nomor order wajib diisi.' };
  }

  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT id, status, assigned_sprinter_id, assigned_sprinter_user_id, assigned_sprinter_name
         FROM sales_orders
         WHERE store_id = ? AND receipt_number = ?`
      )
      .get(storeId, cleanReceipt) as
      | {
          id: number;
          status: string;
          assigned_sprinter_id?: string | null;
          assigned_sprinter_user_id?: string | null;
          assigned_sprinter_name?: string | null;
        }
      | undefined;

    if (!row) {
      return { ok: false as const, error: 'Order tidak ditemukan.' };
    }
    const status = normalizeOrderStatus(row.status);
    if (status === 'cancelled') {
      return { ok: false as const, error: 'Orderan ini sudah dibatalkan oleh konsumen.' };
    }
    if (status === 'printed') {
      return { ok: false as const, error: 'Orderan ini sudah selesai diproses oleh kasir.' };
    }

    const compatible = isSprinterHolderCompatible({
      holderId: row.assigned_sprinter_id,
      holderUserId: row.assigned_sprinter_user_id,
      holderName: row.assigned_sprinter_name,
      sprinterId: sprinter.id,
      sprinterUserId: sprinter.userId,
      storeId,
      storeUserId: options?.storeUserId,
      allowTakeover: Boolean(options?.takeover),
    });

    if (!compatible) {
      return {
        ok: false as const,
        conflict: true,
        holderName: String(row.assigned_sprinter_name || row.assigned_sprinter_user_id || 'Sprinter lain'),
        error: `Orderan ini sedang ditangani oleh ${String(row.assigned_sprinter_name || row.assigned_sprinter_user_id || 'Sprinter lain')}.`,
      };
    }

    const nowIso = new Date().toISOString();
    const nextStatus: OrderStatus = status === 'ready_for_pickup' ? 'ready_for_pickup' : 'preparing';
    db.prepare(
      `UPDATE sales_orders
       SET status = ?,
           assigned_sprinter_id = ?,
           assigned_sprinter_user_id = ?,
           assigned_sprinter_name = ?,
           claimed_at = COALESCE(claimed_at, ?),
           preparing_started_at = COALESCE(preparing_started_at, ?)
       WHERE id = ? AND store_id = ?`
    ).run(
      nextStatus,
      sprinter.id,
      sprinter.userId,
      sprinter.name,
      nowIso,
      nowIso,
      row.id,
      storeId
    );

    const updated = db
      .prepare(
        `SELECT ${SALES_ORDER_SELECT_COLS}
         FROM sales_orders
         WHERE id = ? AND store_id = ?`
      )
      .get(row.id, storeId) as RawSalesOrderRow | undefined;

    return {
      ok: true as const,
      order: updated ? hydrateSalesOrders([updated])[0] : undefined,
    };
  });

  return tx();
}

function recalculateOrderTotalsFromDbItems(orderId: number, storeId: number): void {
  const orderRow = db
    .prepare(
      `SELECT service_fee, priority_fee, developer_fee_share, store_fee_share, original_subtotal_amount, subtotal_amount
       FROM sales_orders
       WHERE id = ? AND store_id = ?`
    )
    .get(orderId, storeId) as
    | {
        service_fee: number;
        priority_fee: number;
        developer_fee_share: number;
        store_fee_share: number;
        original_subtotal_amount: number;
        subtotal_amount: number;
      }
    | undefined;
  if (!orderRow) return;

  const dbItems = db
    .prepare(
      `SELECT id, quantity, unit_price, line_total, prep_status, original_line_total
       FROM sales_order_items
       WHERE order_id = ?
       ORDER BY id ASC`
    )
    .all(orderId) as Array<{
    id: number;
    quantity: number;
    unit_price: number;
    line_total: number;
    prep_status: string;
    original_line_total: number;
  }>;

  let newSubtotal = 0;
  let originalSubtotal = 0;
  let activeCount = 0;

  for (const it of dbItems) {
    const prep = normalizeItemPrepStatus(it.prep_status);
    const origLine =
      it.original_line_total > 0 ? it.original_line_total : Math.max(0, it.quantity * it.unit_price);
    originalSubtotal += origLine;
    if (prep === 'empty') {
      if (it.line_total !== 0 || it.original_line_total !== origLine) {
        db.prepare(`UPDATE sales_order_items SET line_total = 0, original_line_total = ? WHERE id = ?`).run(
          origLine,
          it.id
        );
      }
    } else {
      activeCount += 1;
      newSubtotal += origLine;
      if (it.line_total !== origLine || it.original_line_total !== origLine) {
        db.prepare(`UPDATE sales_order_items SET line_total = ?, original_line_total = ? WHERE id = ?`).run(
          origLine,
          origLine,
          it.id
        );
      }
    }
  }

  const feeCfg = getServiceFeeConfig();
  const baseFee =
    orderRow.service_fee > 0
      ? resolveOrderServiceFeeBreakdown(
          {
            serviceFee: orderRow.service_fee,
            developerFeeShare: orderRow.developer_fee_share,
            storeFeeShare: orderRow.store_fee_share,
            priorityFee: orderRow.priority_fee,
          },
          feeCfg
        )
      : { serviceFee: feeCfg.totalFee, developerShare: feeCfg.developerShare, storeShare: feeCfg.storeShare };

  const effectiveServiceFee = activeCount > 0 ? baseFee.serviceFee : 0;
  const effectiveDevShare = activeCount > 0 ? baseFee.developerShare : 0;
  const effectiveStoreShare = activeCount > 0 ? baseFee.storeShare : 0;
  const newTotal = activeCount > 0 ? newSubtotal + effectiveServiceFee : 0;

  db.prepare(
    `UPDATE sales_orders
     SET subtotal_amount = ?,
         original_subtotal_amount = ?,
         service_fee = ?,
         priority_fee = ?,
         developer_fee_share = ?,
         store_fee_share = ?,
         total_amount = ?
     WHERE id = ? AND store_id = ?`
  ).run(
    newSubtotal,
    Math.max(originalSubtotal, orderRow.original_subtotal_amount || 0),
    effectiveServiceFee,
    effectiveServiceFee,
    effectiveDevShare,
    effectiveStoreShare,
    newTotal,
    orderId,
    storeId
  );
}

export function updateStoreOrderItemPrepStatus(
  storeId: number,
  receiptNumber: string,
  input: {
    itemIndex?: number;
    productId?: number;
    prepStatus: OrderItemPrepStatus;
    checked?: boolean;
    callerId?: string;
    callerUserId?: string;
    storeUserId?: string;
  }
): { ok: boolean; conflict?: boolean; order?: SalesOrderRecord; error?: string } {
  const cleanReceipt = receiptNumber.trim();
  const prepStatus = normalizeItemPrepStatus(input.prepStatus);
  const checkedInt =
    typeof input.checked === 'boolean'
      ? input.checked
        ? 1
        : 0
      : prepStatus === 'ready'
        ? 1
        : 0;
  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT id, status, assigned_sprinter_id, assigned_sprinter_user_id, assigned_sprinter_name
         FROM sales_orders WHERE store_id = ? AND receipt_number = ?`
      )
      .get(storeId, cleanReceipt) as any;
    if (!row) return { ok: false as const, error: 'Order tidak ditemukan.' };
    const status = normalizeOrderStatus(row.status);
    if (status === 'cancelled' || status === 'printed') {
      return { ok: false as const, error: 'Order ini sudah tidak bisa diubah.' };
    }
    const compatible =
      !input.callerId && !input.callerUserId
        ? true
        : isSprinterHolderCompatible({
            holderId: row.assigned_sprinter_id,
            holderUserId: row.assigned_sprinter_user_id,
            holderName: row.assigned_sprinter_name,
            sprinterId: input.callerId,
            sprinterUserId: input.callerUserId,
            storeId,
            storeUserId: input.storeUserId,
          });
    if (!compatible) {
      return {
        ok: false as const,
        conflict: true,
        error: `Order ini sedang ditangani oleh ${row.assigned_sprinter_name || 'Sprinter lain'}.`,
      };
    }

    const items = db
      .prepare(`SELECT id, product_id FROM sales_order_items WHERE order_id = ? ORDER BY id ASC`)
      .all(row.id) as Array<{ id: number; product_id: number }>;

    const targetItem =
      typeof input.itemIndex === 'number' && input.itemIndex >= 0 && input.itemIndex < items.length
        ? items[input.itemIndex]
        : items.find((i) => Number(i.product_id) === Number(input.productId));

    if (!targetItem) {
      return { ok: false as const, error: 'Item barang tidak ditemukan dalam order ini.' };
    }

    db.prepare(`UPDATE sales_order_items SET prep_status = ?, checked = ? WHERE id = ?`).run(
      prepStatus,
      checkedInt,
      targetItem.id
    );
    recalculateOrderTotalsFromDbItems(row.id, storeId);

    const updated = db
      .prepare(`SELECT ${SALES_ORDER_SELECT_COLS} FROM sales_orders WHERE id = ? AND store_id = ?`)
      .get(row.id, storeId) as RawSalesOrderRow | undefined;
    return { ok: true as const, order: updated ? hydrateSalesOrders([updated])[0] : undefined };
  });
  return tx();
}

export function completeSprinterOrderReady(
  storeId: number,
  receiptNumber: string,
  itemsPrep: Array<{ index?: number; productId?: number; prepStatus: OrderItemPrepStatus }>,
  sprinter: { id: string; userId: string; name: string },
  options?: { storeUserId?: string }
): { ok: boolean; conflict?: boolean; order?: SalesOrderRecord; error?: string } {
  const cleanReceipt = receiptNumber.trim();
  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT id, status, assigned_sprinter_id, assigned_sprinter_user_id, assigned_sprinter_name
         FROM sales_orders WHERE store_id = ? AND receipt_number = ?`
      )
      .get(storeId, cleanReceipt) as any;
    if (!row) return { ok: false as const, error: 'Order tidak ditemukan.' };
    const status = normalizeOrderStatus(row.status);
    if (status === 'cancelled') {
      return { ok: false as const, error: 'Orderan ini sudah dibatalkan oleh konsumen.' };
    }
    if (status === 'printed') {
      return { ok: false as const, error: 'Orderan ini sudah selesai dicetak kasir.' };
    }

    const compatible = isSprinterHolderCompatible({
      holderId: row.assigned_sprinter_id,
      holderUserId: row.assigned_sprinter_user_id,
      holderName: row.assigned_sprinter_name,
      sprinterId: sprinter.id,
      sprinterUserId: sprinter.userId,
      storeId,
      storeUserId: options?.storeUserId,
    });
    if (!compatible) {
      return {
        ok: false as const,
        conflict: true,
        error: `Orderan ini sedang ditangani oleh ${row.assigned_sprinter_name || 'Sprinter lain'}.`,
      };
    }

    const dbItems = db
      .prepare(`SELECT id, product_id, prep_status FROM sales_order_items WHERE order_id = ? ORDER BY id ASC`)
      .all(row.id) as Array<{ id: number; product_id: number; prep_status: string }>;

    if (Array.isArray(itemsPrep) && itemsPrep.length > 0) {
      for (let idx = 0; idx < dbItems.length; idx += 1) {
        const dbIt = dbItems[idx];
        const match =
          itemsPrep.find((p) => typeof p.index === 'number' && p.index === idx) ||
          itemsPrep.find((p) => Number(p.productId) === Number(dbIt.product_id));
        if (match) {
          const nextPrep = normalizeItemPrepStatus(match.prepStatus);
          const resolvedPrep = nextPrep === 'pending' ? 'ready' : nextPrep;
          const resolvedChecked = resolvedPrep === 'ready' ? 1 : 0;
          db.prepare(`UPDATE sales_order_items SET prep_status = ?, checked = ? WHERE id = ?`).run(
            resolvedPrep,
            resolvedChecked,
            dbIt.id
          );
        } else if (normalizeItemPrepStatus(dbIt.prep_status) === 'pending') {
          db.prepare(`UPDATE sales_order_items SET prep_status = 'ready', checked = 1 WHERE id = ?`).run(
            dbIt.id
          );
        }
      }
    } else {
      for (const dbIt of dbItems) {
        if (normalizeItemPrepStatus(dbIt.prep_status) === 'pending') {
          db.prepare(`UPDATE sales_order_items SET prep_status = 'ready', checked = 1 WHERE id = ?`).run(
            dbIt.id
          );
        }
      }
    }

    recalculateOrderTotalsFromDbItems(row.id, storeId);

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE sales_orders
       SET status = 'ready_for_pickup',
           assigned_sprinter_id = CASE WHEN assigned_sprinter_id = '' THEN ? ELSE assigned_sprinter_id END,
           assigned_sprinter_user_id = CASE WHEN assigned_sprinter_user_id = '' THEN ? ELSE assigned_sprinter_user_id END,
           assigned_sprinter_name = CASE WHEN assigned_sprinter_name = '' THEN ? ELSE assigned_sprinter_name END,
           claimed_at = COALESCE(claimed_at, ?),
           preparing_started_at = COALESCE(preparing_started_at, ?),
           ready_at = COALESCE(ready_at, ?)
       WHERE id = ? AND store_id = ?`
    ).run(sprinter.id, sprinter.userId, sprinter.name, nowIso, nowIso, nowIso, row.id, storeId);

    const updated = db
      .prepare(`SELECT ${SALES_ORDER_SELECT_COLS} FROM sales_orders WHERE id = ? AND store_id = ?`)
      .get(row.id, storeId) as RawSalesOrderRow | undefined;
    return { ok: true as const, order: updated ? hydrateSalesOrders([updated])[0] : undefined };
  });
  return tx();
}

export const CONSUMER_CANCEL_WINDOW_MS = 120 * 1000;

export function cancelConsumerOrder(
  storeId: number,
  receiptNumber: string,
  input: { sessionId?: string; whatsappNumber?: string; reason?: string; nowMs?: number } = {}
): { ok: boolean; code?: 'NOT_FOUND' | 'WINDOW_EXPIRED' | 'INVALID_STATUS' | 'FORBIDDEN'; order?: SalesOrderRecord; error?: string } {
  const cleanReceipt = receiptNumber.trim();
  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT ${SALES_ORDER_SELECT_COLS}
         FROM sales_orders WHERE store_id = ? AND receipt_number = ?`
      )
      .get(storeId, cleanReceipt) as RawSalesOrderRow | undefined;
    if (!row) {
      return { ok: false as const, code: 'NOT_FOUND' as const, error: 'Order tidak ditemukan.' };
    }

    // Optional caller ownership verification if caller provides sessionId or whatsappNumber
    const reqSession = String(input.sessionId || '').trim();
    const reqPhone = String(input.whatsappNumber || '').replace(/\D/g, '');
    const rowPhone = String(row.whatsapp_number || '').replace(/\D/g, '');
    if (reqSession || reqPhone) {
      const sessionMatch = Boolean(reqSession && row.session_id && reqSession === row.session_id);
      const phoneMatch = Boolean(reqPhone && rowPhone && reqPhone.slice(-8) === rowPhone.slice(-8));
      if (!sessionMatch && !phoneMatch) {
        return {
          ok: false as const,
          code: 'FORBIDDEN' as const,
          error: 'Anda tidak memiliki izin membatalkan order ini.',
        };
      }
    }

    const status = normalizeOrderStatus(row.status);
    if (status === 'cancelled') {
      return {
        ok: false as const,
        code: 'INVALID_STATUS' as const,
        error: 'Orderan ini sudah dibatalkan sebelumnya.',
      };
    }
    if (status === 'ready_for_pickup' || status === 'printed') {
      return {
        ok: false as const,
        code: 'INVALID_STATUS' as const,
        error: 'Orderan sudah selesai disiapkan / dicetak kasir dan tidak dapat dibatalkan.',
      };
    }

    const createdMs = Date.parse(
      row.created_at.includes('T') ? row.created_at : row.created_at.replace(' ', 'T')
    );
    const nowMs = input.nowMs ?? Date.now();
    if (Number.isNaN(createdMs) || nowMs - createdMs > CONSUMER_CANCEL_WINDOW_MS) {
      return {
        ok: false as const,
        code: 'WINDOW_EXPIRED' as const,
        error: 'Batas waktu pembatalan (2 menit) telah berakhir.',
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const reason = String(input.reason || 'Dibatalkan oleh konsumen').trim().slice(0, 200);
    db.prepare(
      `UPDATE sales_orders
       SET status = 'cancelled',
           cancelled_at = ?,
           cancel_reason = ?
       WHERE id = ? AND store_id = ?`
    ).run(nowIso, reason, row.id, storeId);

    const orderItems = db
      .prepare(
        `SELECT product_id, quantity, prep_status
         FROM sales_order_items
         WHERE order_id = ?`
      )
      .all(row.id) as Array<{ product_id: number; quantity: number; prep_status: string }>;

    const restoreStock = db.prepare(
      `UPDATE store_inventory
       SET stock_qty = MIN(1000000, stock_qty + ?),
           updated_at = datetime('now', 'localtime')
       WHERE product_id = ?
         AND EXISTS (SELECT 1 FROM products WHERE id = ? AND store_id = ?)`
    );
    for (const item of orderItems) {
      const pid = Number(item.product_id) || 0;
      const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
      if (pid > 0 && qty > 0 && normalizeItemPrepStatus(item.prep_status) !== 'empty') {
        restoreStock.run(qty, pid, pid, storeId);
      }
    }

    const updated = db
      .prepare(`SELECT ${SALES_ORDER_SELECT_COLS} FROM sales_orders WHERE id = ? AND store_id = ?`)
      .get(row.id, storeId) as RawSalesOrderRow | undefined;
    return {
      ok: true as const,
      order: updated ? hydrateSalesOrders([updated])[0] : undefined,
    };
  });
  return tx();
}

export function listStoreOrdersByStatus(
  storeId: number,
  options: {
    status?: OrderStatus | 'active' | 'all';
    period?: OrderHistoryPeriod | 'all';
    startIso?: string;
    endIso?: string;
  } = {}
): SalesOrderRecord[] {
  const statusFilter = options.status;
  const rows = (
    statusFilter === 'active'
      ? db
          .prepare(
            `SELECT ${SALES_ORDER_SELECT_COLS}
             FROM sales_orders
             WHERE store_id = ? AND status IN ('incoming', 'preparing', 'ready_for_pickup')
             ORDER BY created_at DESC, id DESC`
          )
          .all(storeId)
      : statusFilter === 'incoming' ||
          statusFilter === 'preparing' ||
          statusFilter === 'ready_for_pickup' ||
          statusFilter === 'printed' ||
          statusFilter === 'cancelled'
        ? db
            .prepare(
              `SELECT ${SALES_ORDER_SELECT_COLS}
               FROM sales_orders
               WHERE store_id = ? AND status = ?
               ORDER BY COALESCE(printed_at, ready_at, cancelled_at, created_at) DESC, id DESC`
            )
            .all(storeId, statusFilter)
        : db
            .prepare(
              `SELECT ${SALES_ORDER_SELECT_COLS}
               FROM sales_orders
               WHERE store_id = ?
               ORDER BY COALESCE(printed_at, ready_at, created_at) DESC, id DESC`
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

  if (existing.status === 'cancelled') {
    throw new Error('Orderan ini sudah dibatalkan oleh konsumen dan tidak dapat dicetak.');
  }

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

// --- DEVELOPER LAST ACTIVITY STATE & DEVICE BACKUP ---

const VALID_DEV_TABS = new Set<DevTab>(['pelanggan', 'tagihan', 'kategori', 'iklan', 'hapus']);

export function getDeveloperState(): DeveloperStateRecord {
  const row = db
    .prepare(`SELECT last_tab, last_activity_text, last_updated_at FROM developer_state WHERE id = 1`)
    .get() as { last_tab?: string; last_activity_text?: string; last_updated_at?: string } | undefined;

  const rawTab = String(row?.last_tab || 'pelanggan');
  const lastTab = VALID_DEV_TABS.has(rawTab as DevTab) ? (rawTab as DevTab) : 'pelanggan';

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
    input.lastTab && VALID_DEV_TABS.has(input.lastTab as DevTab)
      ? (input.lastTab as DevTab)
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

export function exportDeveloperStoreBackupRows(): DeveloperStoreBackupRow[] {
  return db
    .prepare(
      `SELECT id, store_code, user_id, owner_user_id, name, owner_name, address, province, city,
              business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
              staff_password_hash, owner_password_hash, is_active, is_registered, ad_mode,
              created_at, updated_at
       FROM stores
       WHERE is_registered = 1
       ORDER BY id ASC`
    )
    .all() as DeveloperStoreBackupRow[];
}

export function restoreDeveloperStoreRows(rows: DeveloperStoreBackupRow[]): number {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  let restoredCount = 0;

  const upsertStmt = db.prepare(`
    INSERT INTO stores (
      store_code, user_id, owner_user_id, name, owner_name, address, province, city,
      business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
      name_normalized, address_normalized, staff_password_hash, owner_password_hash,
      is_active, is_registered, ad_mode, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      owner_user_id = excluded.owner_user_id,
      name = excluded.name,
      owner_name = excluded.owner_name,
      address = excluded.address,
      province = excluded.province,
      city = excluded.city,
      business_category = excluded.business_category,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      parent_store_id = excluded.parent_store_id,
      is_branch = excluded.is_branch,
      branch_label = excluded.branch_label,
      name_normalized = excluded.name_normalized,
      address_normalized = excluded.address_normalized,
      staff_password_hash = excluded.staff_password_hash,
      owner_password_hash = excluded.owner_password_hash,
      is_active = excluded.is_active,
      is_registered = excluded.is_registered,
      ad_mode = excluded.ad_mode,
      updated_at = excluded.updated_at
  `);

  const runRestore = db.transaction(() => {
    for (const r of rows) {
      if (!r || typeof r.user_id !== 'string' || !r.user_id.trim() || typeof r.name !== 'string') {
        continue;
      }
      upsertStmt.run(
        String(r.store_code || `DLN-${crypto.randomUUID().slice(0, 8)}`),
        r.user_id.trim(),
        typeof r.owner_user_id === 'string' ? r.owner_user_id.trim() : '',
        r.name.trim(),
        typeof r.owner_name === 'string' ? r.owner_name.trim() : '',
        typeof r.address === 'string' ? r.address.trim() : '',
        typeof r.province === 'string' ? r.province.trim() : '',
        typeof r.city === 'string' ? r.city.trim() : '',
        typeof r.business_category === 'string' ? r.business_category.trim() : '',
        parseCoordinate(r.latitude),
        parseCoordinate(r.longitude),
        r.parent_store_id ? Number(r.parent_store_id) : null,
        r.is_branch ? 1 : 0,
        typeof r.branch_label === 'string' ? r.branch_label.trim() : '',
        normalizeStoreIdentity(r.name),
        normalizeStoreIdentity(r.address || ''),
        String(r.staff_password_hash || ''),
        typeof r.owner_password_hash === 'string' ? r.owner_password_hash : '',
        r.is_active ? 1 : 0,
        1,
        'developer',
        r.created_at || new Date().toISOString(),
        r.updated_at || new Date().toISOString()
      );
      restoredCount += 1;
    }
  });

  runRestore();
  return restoredCount;
}

export function restoreSingleStoreBackupIfAbsent(
  row: DeveloperStoreBackupRow,
  plainPassword: string,
  roleHint?: 'staff' | 'owner'
): { ok: boolean; role?: 'staff' | 'owner'; store?: StorePublicInfo; error?: string } {
  if (!row || typeof row.user_id !== 'string' || !row.user_id.trim() || typeof row.name !== 'string') {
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

  const matchesStaff =
    typeof row.staff_password_hash === 'string' &&
    row.staff_password_hash.includes(':') &&
    verifyPasswordHash(plainPassword, row.staff_password_hash);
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
    !plainPassword
  ) {
    return { ok: false, error: 'Data toko perangkat tidak valid untuk pemulihan otomatis.' };
  }

  const passwordHash = hashPassword(plainPassword);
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
        id, store_code, user_id, owner_user_id, name, owner_name, address, province, city,
        business_category, latitude, longitude, parent_store_id, is_branch, branch_label,
        name_normalized, address_normalized, staff_password_hash, owner_password_hash,
        is_active, is_open, is_registered, ad_mode
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, 'developer')`
    ).run(
      requestedId,
      `DLN-${crypto.randomUUID().slice(0, 8)}`,
      storeInfo.userId.trim(),
      ownerUserId,
      storeInfo.name.trim(),
      storeInfo.ownerName || '',
      storeInfo.address || '',
      storeInfo.province || '',
      storeInfo.city || '',
      storeInfo.businessCategory || '',
      parseCoordinate(storeInfo.latitude),
      parseCoordinate(storeInfo.longitude),
      storeInfo.parentStoreId ?? null,
      storeInfo.isBranch ? 1 : 0,
      storeInfo.branchLabel || '',
      normalizeStoreIdentity(storeInfo.name),
      normalizeStoreIdentity(storeInfo.address || ''),
      staffHash,
      ownerHash,
      storeInfo.isOpen === false ? 0 : 1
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

// --- SERVICE FEE CONFIG & BILLING SETTLEMENT RECAPS ---

export function getServiceFeeConfig(): ServiceFeeConfig {
  const row = db
    .prepare(`SELECT setting_value FROM app_settings WHERE setting_key = 'service_fee_config'`)
    .get() as { setting_value?: string } | undefined;
  if (!row?.setting_value) {
    return normalizeServiceFeeConfig();
  }
  try {
    const parsed = JSON.parse(row.setting_value) as Partial<ServiceFeeConfig>;
    return normalizeServiceFeeConfig(parsed);
  } catch {
    return normalizeServiceFeeConfig();
  }
}

export function saveServiceFeeConfig(input: Partial<ServiceFeeConfig>): ServiceFeeConfig {
  const normalized = normalizeServiceFeeConfig({
    ...input,
    updatedAt: new Date().toISOString(),
  });
  db.prepare(
    `INSERT OR REPLACE INTO app_settings (setting_key, setting_value) VALUES ('service_fee_config', ?)`
  ).run(JSON.stringify(normalized));
  return normalized;
}

function mapBillingSettlementRow(row: any): BillingSettlementRecord {
  const status: BillingSettlementStatus =
    row.status === 'paid' || row.status === 'pending_verification' ? row.status : 'unpaid';
  return {
    id: String(row.id),
    rootStoreId: Number(row.root_store_id),
    storeId: Number(row.store_id),
    status,
    settledUntilAt: String(row.settled_until_at || ''),
    lastOrderCount: Number(row.last_order_count || 0),
    lastTotalFee: Number(row.last_total_fee || 0),
    lastDeveloperShare: Number(row.last_developer_share || 0),
    lastStoreShare: Number(row.last_store_share || 0),
    ownerNote: String(row.owner_note || ''),
    confirmedAt: row.confirmed_at || null,
    verifiedAt: row.verified_at || null,
    updatedAt: String(row.updated_at || ''),
  };
}

export function getBillingSettlement(rootStoreId: number): BillingSettlementRecord | null {
  const row = db
    .prepare(`SELECT * FROM billing_settlements WHERE root_store_id = ?`)
    .get(rootStoreId) as any;
  return row ? mapBillingSettlementRow(row) : null;
}

export function listAllBillingSettlements(): BillingSettlementRecord[] {
  const rows = db.prepare(`SELECT * FROM billing_settlements ORDER BY root_store_id ASC`).all() as any[];
  return rows.map(mapBillingSettlementRow);
}

export function upsertBillingSettlement(input: {
  rootStoreId: number;
  storeId?: number;
  status: BillingSettlementStatus;
  settledUntilAt?: string;
  lastOrderCount?: number;
  lastTotalFee?: number;
  lastDeveloperShare?: number;
  lastStoreShare?: number;
  ownerNote?: string;
  confirmedAt?: string | null;
  verifiedAt?: string | null;
}): BillingSettlementRecord {
  const existing = getBillingSettlement(input.rootStoreId);
  const id = `root_${input.rootStoreId}`;
  const nowIso = new Date().toISOString();
  const next: BillingSettlementRecord = {
    id,
    rootStoreId: input.rootStoreId,
    storeId: input.storeId ?? existing?.storeId ?? input.rootStoreId,
    status: input.status,
    settledUntilAt:
      input.settledUntilAt !== undefined
        ? input.settledUntilAt
        : existing?.settledUntilAt || '',
    lastOrderCount:
      input.lastOrderCount !== undefined
        ? Math.max(0, Math.round(Number(input.lastOrderCount) || 0))
        : existing?.lastOrderCount || 0,
    lastTotalFee:
      input.lastTotalFee !== undefined
        ? Math.max(0, Math.round(Number(input.lastTotalFee) || 0))
        : existing?.lastTotalFee || 0,
    lastDeveloperShare:
      input.lastDeveloperShare !== undefined
        ? Math.max(0, Math.round(Number(input.lastDeveloperShare) || 0))
        : existing?.lastDeveloperShare || 0,
    lastStoreShare:
      input.lastStoreShare !== undefined
        ? Math.max(0, Math.round(Number(input.lastStoreShare) || 0))
        : existing?.lastStoreShare || 0,
    ownerNote:
      input.ownerNote !== undefined
        ? String(input.ownerNote || '').trim().slice(0, 300)
        : existing?.ownerNote || '',
    confirmedAt:
      input.confirmedAt !== undefined ? input.confirmedAt : existing?.confirmedAt || null,
    verifiedAt:
      input.verifiedAt !== undefined ? input.verifiedAt : existing?.verifiedAt || null,
    updatedAt: nowIso,
  };

  db.prepare(
    `INSERT INTO billing_settlements (
       id, root_store_id, store_id, status, settled_until_at,
       last_order_count, last_total_fee, last_developer_share, last_store_share,
       owner_note, confirmed_at, verified_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(root_store_id) DO UPDATE SET
       store_id = excluded.store_id,
       status = excluded.status,
       settled_until_at = excluded.settled_until_at,
       last_order_count = excluded.last_order_count,
       last_total_fee = excluded.last_total_fee,
       last_developer_share = excluded.last_developer_share,
       last_store_share = excluded.last_store_share,
       owner_note = excluded.owner_note,
       confirmed_at = excluded.confirmed_at,
       verified_at = excluded.verified_at,
       updated_at = excluded.updated_at`
  ).run(
    next.id,
    next.rootStoreId,
    next.storeId,
    next.status,
    next.settledUntilAt,
    next.lastOrderCount,
    next.lastTotalFee,
    next.lastDeveloperShare,
    next.lastStoreShare,
    next.ownerNote,
    next.confirmedAt,
    next.verifiedAt,
    next.updatedAt
  );

  return next;
}

export function buildBillingRecapGroups(options?: {
  rootStoreId?: number;
  nowMs?: number;
}): {
  config: ServiceFeeConfig;
  groups: BillingGroupSummary[];
} {
  const config = getServiceFeeConfig();
  const nowMs = options?.nowMs ?? Date.now();
  const allStores = listAllStoresForAdmin();
  const settlements = listAllBillingSettlements();
  const settlementMap = new Map<number, BillingSettlementRecord>();
  for (const s of settlements) {
    settlementMap.set(s.rootStoreId, s);
  }

  const storesByRoot = new Map<number, StorePublicInfo[]>();
  const storeByIdMap = new Map<number, StorePublicInfo>();
  for (const st of allStores) {
    storeByIdMap.set(st.id, st);
  }
  for (const st of allStores) {
    const rootId = st.parentStoreId && storeByIdMap.has(st.parentStoreId) ? st.parentStoreId : st.id;
    if (options?.rootStoreId && rootId !== options.rootStoreId) continue;
    const arr = storesByRoot.get(rootId) || [];
    arr.push(st);
    storesByRoot.set(rootId, arr);
  }

  const allOrdersRaw = db
    .prepare(
      `SELECT ${SALES_ORDER_SELECT_COLS}
       FROM sales_orders
       ORDER BY created_at ASC, id ASC`
    )
    .all() as RawSalesOrderRow[];
  const allOrders = hydrateSalesOrders(allOrdersRaw);
  const ordersByStore = new Map<number, SalesOrderRecord[]>();
  for (const order of allOrders) {
    const arr = ordersByStore.get(order.storeId) || [];
    arr.push(order);
    ordersByStore.set(order.storeId, arr);
  }

  const groups: BillingGroupSummary[] = [];
  for (const [rootId, members] of storesByRoot.entries()) {
    const sortedMembers = [...members].sort(
      (a, b) => Number(Boolean(a.isBranch)) - Number(Boolean(b.isBranch)) || a.id - b.id
    );
    const mainStore = sortedMembers.find((m) => m.id === rootId) || sortedMembers[0];
    const settlement = settlementMap.get(rootId) || null;
    const settledUntilMs =
      settlement?.settledUntilAt && !Number.isNaN(Date.parse(settlement.settledUntilAt))
        ? Date.parse(settlement.settledUntilAt)
        : 0;

    let groupCash = 0;
    let groupBank = 0;
    let groupEwallet = 0;
    let groupTotalTx = 0;
    let groupTotalFee = 0;
    let groupDevShare = 0;
    let groupStoreShare = 0;
    let oldestUnpaidAt: string | null = null;
    let latestUnpaidAt: string | null = null;

    const branchRows: BillingBranchBreakdown[] = sortedMembers.map((st) => {
      const storeOrders = ordersByStore.get(st.id) || [];
      let cashCount = 0;
      let bankCount = 0;
      let ewalletCount = 0;
      let totalTransactions = 0;
      let totalServiceFee = 0;
      let totalDeveloperShare = 0;
      let totalStoreShare = 0;
      let bOldest: string | null = null;
      let bLatest: string | null = null;

      for (const ord of storeOrders) {
        if (ord.status === 'cancelled') continue;
        const createdMs = Date.parse(
          ord.createdAt.includes('T') ? ord.createdAt : ord.createdAt.replace(' ', 'T')
        );
        if (settledUntilMs > 0 && !Number.isNaN(createdMs) && createdMs <= settledUntilMs) {
          continue;
        }
        const split = resolveOrderServiceFeeBreakdown(ord, config);
        if (ord.paymentMethod === 'bank_transfer') bankCount += 1;
        else if (ord.paymentMethod === 'ewallet_qris') ewalletCount += 1;
        else cashCount += 1;

        totalTransactions += 1;
        totalServiceFee += split.serviceFee;
        totalDeveloperShare += split.developerShare;
        totalStoreShare += split.storeShare;

        if (!bOldest || ord.createdAt < bOldest) bOldest = ord.createdAt;
        if (!bLatest || ord.createdAt > bLatest) bLatest = ord.createdAt;
      }

      groupCash += cashCount;
      groupBank += bankCount;
      groupEwallet += ewalletCount;
      groupTotalTx += totalTransactions;
      groupTotalFee += totalServiceFee;
      groupDevShare += totalDeveloperShare;
      groupStoreShare += totalStoreShare;
      if (bOldest && (!oldestUnpaidAt || bOldest < oldestUnpaidAt)) oldestUnpaidAt = bOldest;
      if (bLatest && (!latestUnpaidAt || bLatest > latestUnpaidAt)) latestUnpaidAt = bLatest;

      return {
        storeId: st.id,
        storeName: st.name,
        branchLabel: st.branchLabel || '',
        isBranch: Boolean(st.isBranch),
        city: st.city || '',
        province: st.province || '',
        businessCategory: st.businessCategory || '',
        cashCount,
        bankCount,
        ewalletCount,
        totalTransactions,
        totalServiceFee,
        totalDeveloperShare,
        totalStoreShare,
        oldestUnpaidAt: bOldest,
        latestUnpaidAt: bLatest,
      };
    });

    const overdue = calculateBillingOverdueMetrics(oldestUnpaidAt, config.maxLateDays, nowMs);
    const settlementStatus: BillingSettlementStatus =
      groupTotalTx === 0 && settlement?.status === 'paid'
        ? 'paid'
        : settlement?.status === 'pending_verification' && groupTotalTx > 0
          ? 'pending_verification'
          : groupTotalTx === 0
            ? 'paid'
            : 'unpaid';

    groups.push({
      rootStoreId: rootId,
      mainStore,
      branches: branchRows,
      cashCount: groupCash,
      bankCount: groupBank,
      ewalletCount: groupEwallet,
      totalTransactions: groupTotalTx,
      totalServiceFee: groupTotalFee,
      totalDeveloperShare: groupDevShare,
      totalStoreShare: groupStoreShare,
      oldestUnpaidAt,
      latestUnpaidAt,
      daysElapsed: overdue.daysElapsed,
      daysRemaining: overdue.daysRemaining,
      maxLateDays: config.maxLateDays,
      dueStatus: overdue.dueStatus,
      settlementStatus,
      settlement,
    });
  }

  groups.sort((a, b) => b.daysElapsed - a.daysElapsed || b.totalServiceFee - a.totalServiceFee);
  return { config, groups };
}

// --- APP SETTINGS & WEB PUSH SUBSCRIPTIONS ---

export function getAppSetting(key: string): string | null {
  const row = db
    .prepare(`SELECT setting_value FROM app_settings WHERE setting_key = ?`)
    .get(key) as { setting_value?: string } | undefined;
  return typeof row?.setting_value === 'string' ? row.setting_value : null;
}

export function setAppSetting(key: string, value: string): void {
  db.prepare(
    `INSERT OR REPLACE INTO app_settings (setting_key, setting_value) VALUES (?, ?)`
  ).run(key, value);
}

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  storeId: number | null;
  userId: string;
  phone: string;
  trackedReceipts: string[];
  updatedAt: string;
}

function normalizePushPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('62') && digits.length >= 9) return `0${digits.slice(2)}`;
  if (digits.startsWith('8') && digits.length >= 8) return `0${digits}`;
  return digits;
}

function parseReceiptListJson(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((item) => String(item || '').trim().toUpperCase())
          .filter((r) => Boolean(r) && r.length <= 64)
      )
    ).slice(0, 40);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parseReceiptListJson(parsed);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function mapPushSubscriptionRow(row: any): PushSubscriptionRecord {
  const rawRole = String(row.role || 'consumer').trim().toLowerCase();
  const role: PushSubscriptionRecord['role'] =
    rawRole === 'developer'
      ? 'developer'
      : rawRole === 'owner'
        ? 'owner'
        : rawRole === 'sprinter'
          ? 'sprinter'
          : rawRole === 'staff'
            ? 'staff'
            : 'consumer';
  return {
    endpoint: String(row.endpoint),
    p256dh: String(row.p256dh),
    auth: String(row.auth),
    role,
    storeId: row.store_id ? Number(row.store_id) : null,
    userId: String(row.user_id || ''),
    phone: String(row.phone || ''),
    trackedReceipts: parseReceiptListJson(row.tracked_receipts_json),
    updatedAt: String(row.updated_at || ''),
  };
}

export function upsertPushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  storeId?: number | null;
  userId?: string;
  phone?: string;
  trackedReceipts?: string[];
}): void {
  const endpoint = String(input.endpoint || '').trim();
  const p256dh = String(input.p256dh || '').trim();
  const auth = String(input.auth || '').trim();
  if (!endpoint || !p256dh || !auth) {
    throw new Error('Data langganan notifikasi tidak lengkap.');
  }
  const existing = db
    .prepare(`SELECT tracked_receipts_json, phone, user_id FROM push_subscriptions WHERE endpoint = ?`)
    .get(endpoint) as { tracked_receipts_json?: string; phone?: string; user_id?: string } | undefined;

  const mergedReceipts = Array.from(
    new Set([
      ...parseReceiptListJson(input.trackedReceipts || []),
      ...(input.role === 'consumer' ? parseReceiptListJson(existing?.tracked_receipts_json) : []),
    ])
  ).slice(0, 40);

  const normPhone = normalizePushPhone(input.phone || (input.role === 'consumer' ? existing?.phone || '' : ''));
  const cleanUserId = String(input.userId || '').trim().slice(0, 80);
  const storeId =
    input.storeId && Number.isInteger(Number(input.storeId)) && Number(input.storeId) > 0
      ? Number(input.storeId)
      : null;
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT OR REPLACE INTO push_subscriptions (
       endpoint, p256dh, auth, role, store_id, user_id, phone, tracked_receipts_json, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    endpoint,
    p256dh,
    auth,
    input.role,
    storeId,
    cleanUserId,
    normPhone,
    JSON.stringify(mergedReceipts),
    nowIso
  );
}

export function deletePushSubscription(endpoint: string): void {
  const clean = String(endpoint || '').trim();
  if (!clean) return;
  db.prepare(`DELETE FROM push_subscriptions WHERE endpoint = ?`).run(clean);
}

export function listPushSubscriptionsForStoreStaff(
  storeId: number,
  targetRoles: Array<'staff' | 'sprinter' | 'owner'> = ['staff', 'sprinter', 'owner']
): PushSubscriptionRecord[] {
  if (!Number.isInteger(storeId) || storeId <= 0 || targetRoles.length === 0) return [];
  const rolePlaceholders = targetRoles.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT * FROM push_subscriptions
       WHERE store_id = ? AND role IN (${rolePlaceholders})`
    )
    .all(storeId, ...targetRoles) as any[];
  return rows.map(mapPushSubscriptionRow);
}

export function listPushSubscriptionsForDevelopers(): PushSubscriptionRecord[] {
  const rows = db
    .prepare(`SELECT * FROM push_subscriptions WHERE role = 'developer'`)
    .all() as any[];
  return rows.map(mapPushSubscriptionRow);
}

export function listPushSubscriptionsForConsumerOrder(params: {
  receiptNumber?: string;
  whatsappNumber?: string;
}): PushSubscriptionRecord[] {
  const normReceipt = String(params.receiptNumber || '').trim().toUpperCase();
  const normPhone = normalizePushPhone(params.whatsappNumber || '');
  if (!normReceipt && !normPhone) return [];

  const rows = db
    .prepare(`SELECT * FROM push_subscriptions WHERE role = 'consumer'`)
    .all() as any[];

  return rows
    .map(mapPushSubscriptionRow)
    .filter((sub) => {
      if (normReceipt && sub.trackedReceipts.includes(normReceipt)) return true;
      if (normPhone && sub.phone && sub.phone === normPhone) return true;
      return false;
    });
}

export interface FcmDeviceTokenRecord {
  tokenId: string;
  fcmToken: string;
  userId: string;
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  outletId: string;
  storeId: number | null;
  phone: string;
  trackedReceipts: string[];
  platform: string;
  updatedAt: string;
}

function mapFcmDeviceTokenRow(row: any): FcmDeviceTokenRecord {
  const rawRole = String(row.role || 'consumer');
  const role: FcmDeviceTokenRecord['role'] =
    rawRole === 'developer' ||
    rawRole === 'owner' ||
    rawRole === 'sprinter' ||
    rawRole === 'staff'
      ? rawRole
      : 'consumer';
  return {
    tokenId: String(row.token_id || ''),
    fcmToken: String(row.fcm_token || ''),
    userId: String(row.user_id || ''),
    role,
    outletId: String(row.outlet_id || ''),
    storeId: row.store_id ? Number(row.store_id) : null,
    phone: String(row.phone || ''),
    trackedReceipts: parseReceiptListJson(row.tracked_receipts_json),
    platform: String(row.platform || 'web'),
    updatedAt: String(row.updated_at || ''),
  };
}

export function upsertFcmDeviceToken(input: {
  tokenId: string;
  fcmToken: string;
  userId?: string;
  role: 'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer';
  outletId?: string;
  storeId?: number | null;
  phone?: string;
  trackedReceipts?: string[];
  platform?: string;
}): FcmDeviceTokenRecord {
  const tokenId = String(input.tokenId || '').trim().slice(0, 128);
  const fcmToken = String(input.fcmToken || '').trim().slice(0, 512);
  if (!tokenId || !fcmToken) {
    throw new Error('Token perangkat FCM wajib diisi.');
  }
  const storeId =
    input.storeId && Number.isInteger(Number(input.storeId)) && Number(input.storeId) > 0
      ? Number(input.storeId)
      : null;
  const outletId = String(input.outletId || (storeId ? String(storeId) : '')).trim().slice(0, 64);
  const userId = String(input.userId || '').trim().slice(0, 80);
  const normPhone = normalizePushPhone(input.phone || '');
  const trackedReceipts = parseReceiptListJson(input.trackedReceipts || []);
  const platform = String(input.platform || 'web').trim().slice(0, 32) || 'web';
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT OR REPLACE INTO fcm_tokens (
       token_id, fcm_token, user_id, role, outlet_id, store_id, phone, tracked_receipts_json, platform, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    tokenId,
    fcmToken,
    userId,
    input.role,
    outletId,
    storeId,
    normPhone,
    JSON.stringify(trackedReceipts),
    platform,
    nowIso
  );

  return {
    tokenId,
    fcmToken,
    userId,
    role: input.role,
    outletId,
    storeId,
    phone: normPhone,
    trackedReceipts,
    platform,
    updatedAt: nowIso,
  };
}

export function deleteFcmDeviceToken(params: { tokenId?: string; fcmToken?: string }): void {
  const cleanId = String(params.tokenId || '').trim();
  const cleanToken = String(params.fcmToken || '').trim();
  if (cleanId) {
    db.prepare(`DELETE FROM fcm_tokens WHERE token_id = ?`).run(cleanId);
  }
  if (cleanToken) {
    db.prepare(`DELETE FROM fcm_tokens WHERE fcm_token = ?`).run(cleanToken);
  }
}

export function listFcmDeviceTokensByFilter(params: {
  roles?: Array<'consumer' | 'staff' | 'sprinter' | 'owner' | 'developer'>;
  storeId?: number | null;
  outletId?: string;
  phone?: string;
  receiptNumber?: string;
}): FcmDeviceTokenRecord[] {
  const roles = Array.isArray(params.roles) && params.roles.length > 0 ? params.roles : [];
  let rows: any[] = [];
  if (roles.length > 0) {
    const placeholders = roles.map(() => '?').join(',');
    rows = db.prepare(`SELECT * FROM fcm_tokens WHERE role IN (${placeholders})`).all(...roles) as any[];
  } else {
    rows = db.prepare(`SELECT * FROM fcm_tokens`).all() as any[];
  }
  const targetOutlet = String(
    params.outletId || (params.storeId ? String(params.storeId) : '')
  ).trim();
  const normPhone = normalizePushPhone(params.phone || '');
  const normReceipt = String(params.receiptNumber || '').trim().toUpperCase();

  return rows
    .map(mapFcmDeviceTokenRow)
    .filter((rec) => {
      if (targetOutlet && rec.outletId && rec.outletId !== targetOutlet && rec.storeId !== Number(targetOutlet)) {
        return false;
      }
      if (rec.role === 'consumer' && (normPhone || normReceipt)) {
        const phoneMatch = Boolean(normPhone && rec.phone && rec.phone === normPhone);
        const receiptMatch = Boolean(normReceipt && rec.trackedReceipts.includes(normReceipt));
        return phoneMatch || receiptMatch;
      }
      return true;
    });
}


