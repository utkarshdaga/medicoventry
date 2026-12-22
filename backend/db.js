const path = require("path");
const Database = require("better-sqlite3");

// MEDSTORE_DB lets a test/demo run point at a different database file.
const db = new Database(process.env.MEDSTORE_DB || path.join(__dirname, "inventory.db"));

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('PMBI', 'Private')),
    supplier TEXT NOT NULL,
    drug_code TEXT,
    barcode TEXT,
    mrp REAL NOT NULL,
    purchase_price REAL NOT NULL,
    current_stock INTEGER NOT NULL DEFAULT 0,
    units INTEGER,
    expiry_date TEXT
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_order_number TEXT NOT NULL,
    pmbi_bill_number TEXT,
    private_bill_number TEXT,
    customer_name TEXT,
    discount_type TEXT CHECK (discount_type IN ('amount', 'percent')),
    discount_value REAL DEFAULT 0,
    pmbi_subtotal REAL NOT NULL DEFAULT 0,
    private_subtotal REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL REFERENCES sales(id),
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    mrp REAL NOT NULL,
    overridden_price REAL,
    quantity INTEGER NOT NULL,
    line_total REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bill_counters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    counter_type TEXT NOT NULL,
    period TEXT NOT NULL,
    last_number INTEGER NOT NULL DEFAULT 0,
    UNIQUE(counter_type, period)
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`);

// Migrate admin password from config/admin.json into DB on first run
const _pwRow = db.prepare("SELECT value FROM store_settings WHERE key = 'admin_password'").get();
if (!_pwRow) {
  let pw = "";
  try {
    const fs = require("fs");
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config", "admin.json"), "utf-8"));
    pw = cfg.clearInventoryPassword || "";
  } catch {}
  db.prepare("INSERT INTO store_settings (key, value) VALUES ('admin_password', ?)").run(pw);
}

const columns = db.prepare("PRAGMA table_info(products)").all();
if (!columns.some((col) => col.name === "units")) {
  db.exec("ALTER TABLE products ADD COLUMN units INTEGER");
}

module.exports = db;
