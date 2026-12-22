const express = require("express");
const db = require("../db");

const router = express.Router();

const LOW_STOCK_THRESHOLD = 10;
const TREND_DAYS = 30;

// GET /api/dashboard — business overview: revenue, margin, category mix,
// stock risks (low stock, expiry) and top sellers. All dates are local time.
router.get("/", (req, res) => {
  const salesAgg = (where) =>
    db
      .prepare(
        `SELECT COUNT(*) AS orders,
                COALESCE(SUM(grand_total), 0) AS revenue,
                COALESCE(SUM(pmbi_subtotal), 0) AS pmbi,
                COALESCE(SUM(private_subtotal), 0) AS private,
                COALESCE(SUM(discount_amount), 0) AS discount,
                COALESCE(SUM(CASE WHEN pmbi_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS pmbiBills,
                COALESCE(SUM(CASE WHEN private_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS privateBills,
                COALESCE(SUM(CASE WHEN pmbi_bill_number IS NOT NULL AND private_bill_number IS NOT NULL THEN 1 ELSE 0 END), 0) AS bothBills
         FROM sales WHERE ${where}`
      )
      .get();

  const today = salesAgg("date(created_at) = date('now', 'localtime')");
  const yesterday = salesAgg("date(created_at) = date('now', 'localtime', '-1 day')");
  const month = salesAgg("strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')");

  // Cost of goods sold this month, at each product's current purchase price.
  const cogs = db
    .prepare(
      `SELECT COALESCE(SUM(si.quantity * p.purchase_price), 0) AS cost
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN products p ON p.id = si.product_id
       WHERE strftime('%Y-%m', s.created_at) = strftime('%Y-%m', 'now', 'localtime')`
    )
    .get().cost;

  const dailyRows = db
    .prepare(
      `SELECT date(created_at) AS day,
              SUM(pmbi_subtotal) AS pmbi,
              SUM(private_subtotal) AS private,
              SUM(grand_total) AS revenue,
              COUNT(*) AS orders
       FROM sales
       WHERE date(created_at) >= date('now', 'localtime', ?)
       GROUP BY day`
    )
    .all(`-${TREND_DAYS - 1} days`);
  const byDay = Object.fromEntries(dailyRows.map((r) => [r.day, r]));
  const todayRow = db.prepare("SELECT date('now', 'localtime') AS d").get().d;
  const daily = [];
  const base = new Date(`${todayRow}T00:00:00`);
  for (let i = TREND_DAYS - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const r = byDay[key];
    daily.push({ day: key, pmbi: r?.pmbi || 0, private: r?.private || 0, revenue: r?.revenue || 0, orders: r?.orders || 0 });
  }

  const inventory = db
    .prepare(
      `SELECT COUNT(*) AS products,
              COALESCE(SUM(MAX(current_stock, 0) * purchase_price), 0) AS stockValue,
              COALESCE(SUM(CASE WHEN current_stock <= 0 THEN 1 ELSE 0 END), 0) AS outOfStock,
              COALESCE(SUM(CASE WHEN current_stock > 0 AND current_stock <= ? THEN 1 ELSE 0 END), 0) AS lowStock
       FROM products`
    )
    .get(LOW_STOCK_THRESHOLD);

  const lowStockItems = db
    .prepare(
      `SELECT id, name, category, current_stock, supplier FROM products
       WHERE current_stock <= ? ORDER BY current_stock ASC, name LIMIT 8`
    )
    .all(LOW_STOCK_THRESHOLD);

  // Stock at risk of expiry, valued at purchase price, bucketed by days left.
  const expiryBuckets = db
    .prepare(
      `SELECT
         CASE
           WHEN expiry_date < date('now', 'localtime') THEN 'expired'
           WHEN expiry_date <= date('now', 'localtime', '+30 days') THEN 'd30'
           WHEN expiry_date <= date('now', 'localtime', '+60 days') THEN 'd60'
           ELSE 'd90'
         END AS bucket,
         COUNT(*) AS products,
         SUM(current_stock * purchase_price) AS value
       FROM products
       WHERE expiry_date IS NOT NULL AND expiry_date != '' AND current_stock > 0
         AND expiry_date <= date('now', 'localtime', '+90 days')
       GROUP BY bucket`
    )
    .all();
  const expiry = { expired: { products: 0, value: 0 }, d30: { products: 0, value: 0 }, d60: { products: 0, value: 0 }, d90: { products: 0, value: 0 } };
  expiryBuckets.forEach((b) => (expiry[b.bucket] = { products: b.products, value: b.value || 0 }));

  const expiringItems = db
    .prepare(
      `SELECT id, name, category, current_stock, expiry_date, purchase_price FROM products
       WHERE expiry_date IS NOT NULL AND expiry_date != '' AND current_stock > 0
         AND expiry_date <= date('now', 'localtime', '+90 days')
       ORDER BY expiry_date ASC LIMIT 8`
    )
    .all();

  const topSellers = db
    .prepare(
      `SELECT si.product_name AS name, si.category, SUM(si.quantity) AS quantity, SUM(si.line_total) AS revenue
       FROM sale_items si JOIN sales s ON s.id = si.sale_id
       WHERE date(s.created_at) >= date('now', 'localtime', ?)
       GROUP BY si.product_id, si.product_name
       ORDER BY revenue DESC LIMIT 6`
    )
    .all(`-${TREND_DAYS - 1} days`);

  res.json({
    today,
    yesterday,
    month: { ...month, cogs, grossProfit: month.revenue - cogs },
    daily,
    inventory,
    lowStockItems,
    expiry,
    expiringItems,
    topSellers,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
  });
});

module.exports = router;
