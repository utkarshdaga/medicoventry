const express = require("express");
const db = require("../db");
const { buildSalesExport } = require("../lib/buildSalesExport");
const { getClearInventoryPassword } = require("../lib/adminConfig");
const { backupDb } = require("../lib/backupDb");

const router = express.Router();

function getNextCounter(counterType, period) {
  const existing = db
    .prepare("SELECT last_number FROM bill_counters WHERE counter_type = ? AND period = ?")
    .get(counterType, period);
  const next = existing ? existing.last_number + 1 : 1;
  db.prepare(`
    INSERT INTO bill_counters (counter_type, period, last_number)
    VALUES (?, ?, ?)
    ON CONFLICT(counter_type, period) DO UPDATE SET last_number = excluded.last_number
  `).run(counterType, period, next);
  return next;
}

// GET /api/sales/search?q=<term>
// Billing counter lookup: exact barcode → exact drug_code → fuzzy name/barcode/drug_code
router.get("/search", (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) return res.json([]);

  let rows = db
    .prepare("SELECT * FROM products WHERE barcode = ? AND barcode != '' ORDER BY name")
    .all(q);

  if (rows.length === 0) {
    rows = db
      .prepare("SELECT * FROM products WHERE drug_code = ? AND drug_code != '' ORDER BY name")
      .all(q);
  }

  if (rows.length === 0) {
    const like = `%${q}%`;
    rows = db
      .prepare(
        `SELECT * FROM products
         WHERE name LIKE ? OR barcode LIKE ? OR drug_code LIKE ?
         ORDER BY name LIMIT 20`
      )
      .all(like, like, like);
  }

  res.json(rows);
});

// POST /api/sales — record a completed sale, decrement stock, return bill numbers
router.post("/", (req, res) => {
  const { customer_name, discount_type, discount_value } = req.body;
  const rawItems = req.body.items;

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }

  // Name, category and MRP always come from the database, never from the browser.
  const getProduct = db.prepare("SELECT * FROM products WHERE id = ?");
  const items = [];
  for (const raw of rawItems) {
    const product = getProduct.get(raw.product_id);
    if (!product) {
      return res.status(400).json({
        error: `"${raw.product_name || "A product"}" no longer exists in inventory. Remove it from the cart.`,
      });
    }
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ error: `Invalid quantity for "${product.name}"` });
    }
    let overridden = null;
    if (raw.overridden_price !== null && raw.overridden_price !== undefined && raw.overridden_price !== "") {
      overridden = Number(raw.overridden_price);
      if (!Number.isFinite(overridden) || overridden < 0) {
        return res.status(400).json({ error: `Invalid price for "${product.name}"` });
      }
    }
    items.push({
      product_id: product.id,
      product_name: product.name,
      category: product.category,
      mrp: product.mrp,
      overridden_price: overridden,
      quantity,
    });
  }

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const monthStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  const pmbiItems = items.filter((i) => i.category === "PMBI");
  const privateItems = items.filter((i) => i.category === "Private");

  const pmbiSubtotal = pmbiItems.reduce((sum, i) => {
    const price = i.overridden_price != null ? i.overridden_price : i.mrp;
    return sum + price * i.quantity;
  }, 0);

  const privateSubtotal = privateItems.reduce((sum, i) => {
    const price = i.overridden_price != null ? i.overridden_price : i.mrp;
    return sum + price * i.quantity;
  }, 0);

  const totalBeforeDiscount = pmbiSubtotal + privateSubtotal;
  let parsedDiscountValue = Math.max(0, parseFloat(discount_value) || 0);
  let discountAmount = 0;
  // Discount can never exceed the bill: ₹ is capped at the total, % at 100.
  if (discount_type === "amount") {
    discountAmount = Math.min(totalBeforeDiscount, parsedDiscountValue);
  } else if (discount_type === "percent") {
    parsedDiscountValue = Math.min(100, parsedDiscountValue);
    discountAmount = (totalBeforeDiscount * parsedDiscountValue) / 100;
  }
  discountAmount = Math.round(discountAmount * 100) / 100;

  const grandTotal = Math.round(Math.max(0, totalBeforeDiscount - discountAmount));

  const createSale = db.transaction(() => {
    const saleOrderNum = getNextCounter("sale_order", monthStr);
    const saleOrderNumber = `${monthStr.replace("-", "")}-${String(saleOrderNum).padStart(4, "0")}`;

    let pmbiBillNumber = null;
    let privateBillNumber = null;

    if (pmbiItems.length > 0) {
      const n = getNextCounter("pmbi_bill", dateStr);
      pmbiBillNumber = `P-${String(n).padStart(3, "0")}`;
    }
    if (privateItems.length > 0) {
      const n = getNextCounter("private_bill", dateStr);
      privateBillNumber = `V-${String(n).padStart(3, "0")}`;
    }

    const saleResult = db
      .prepare(
        `INSERT INTO sales (
          sale_order_number, pmbi_bill_number, private_bill_number,
          customer_name, discount_type, discount_value,
          pmbi_subtotal, private_subtotal, discount_amount, grand_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        saleOrderNumber,
        pmbiBillNumber,
        privateBillNumber,
        customer_name || null,
        discount_type || null,
        parsedDiscountValue,
        pmbiSubtotal,
        privateSubtotal,
        discountAmount,
        grandTotal
      );

    const saleId = saleResult.lastInsertRowid;

    for (const item of items) {
      const effectivePrice = item.overridden_price != null ? item.overridden_price : item.mrp;
      const lineTotal = effectivePrice * item.quantity;

      db.prepare(
        `INSERT INTO sale_items (
          sale_id, product_id, product_name, category,
          mrp, overridden_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        saleId,
        item.product_id,
        item.product_name,
        item.category,
        item.mrp,
        item.overridden_price != null ? item.overridden_price : null,
        item.quantity,
        lineTotal
      );

      db.prepare(
        "UPDATE products SET current_stock = current_stock - ? WHERE id = ?"
      ).run(item.quantity, item.product_id);
    }

    return {
      saleOrderNumber,
      pmbiBillNumber,
      privateBillNumber,
      pmbiSubtotal,
      privateSubtotal,
      discountAmount,
      grandTotal,
      customerName: customer_name || null,
      pmbiItems,
      privateItems,
      discountType: discount_type || null,
      discountValue: parsedDiscountValue,
      createdAt: now.toISOString(),
    };
  });

  try {
    const result = createSale();
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sales/today-summary
router.get("/today-summary", (req, res) => {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS order_count, COALESCE(SUM(grand_total), 0) AS total_sales
       FROM sales WHERE date(created_at) = date('now', 'localtime')`
    )
    .get();
  res.json({ orderCount: row.order_count, totalSales: row.total_sales });
});

const SORTABLE_COLS = [
  "sale_order_number",
  "created_at",
  "customer_name",
  "pmbi_bill_number",
  "private_bill_number",
  "pmbi_subtotal",
  "private_subtotal",
  "grand_total",
  "discount_amount",
];

// Shared WHERE / ORDER BY builder for /history and /export
function buildHistoryQuery({ from, to, category, q, sortBy, sortDir }) {
  const col = SORTABLE_COLS.includes(sortBy) ? sortBy : "created_at";
  const dir = sortDir === "asc" ? "ASC" : "DESC";
  const conditions = [];
  const params = [];
  if (from) { conditions.push("date(created_at) >= ?"); params.push(from); }
  if (to) { conditions.push("date(created_at) <= ?"); params.push(to); }
  if (category === "PMBI") conditions.push("pmbi_bill_number IS NOT NULL");
  if (category === "Private") conditions.push("private_bill_number IS NOT NULL");
  if (q && q.trim()) {
    conditions.push("(customer_name LIKE ? OR sale_order_number LIKE ?)");
    params.push(`%${q.trim()}%`, `%${q.trim()}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  // id as tie-breaker keeps paging stable when many rows share a value
  return { where, params, orderBy: `ORDER BY ${col} ${dir}, id ${dir}` };
}

// GET /api/sales/history — filterable, sortable, paged list
// Returns { rows, total, totalSales, page, pageSize }
router.get("/history", (req, res) => {
  const { where, params, orderBy } = buildHistoryQuery(req.query);
  const pageSize = Math.min(500, Math.max(1, parseInt(req.query.pageSize, 10) || 50));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);

  const agg = db
    .prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(grand_total), 0) AS totalSales FROM sales ${where}`)
    .get(...params);
  const rows = db
    .prepare(`SELECT * FROM sales ${where} ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, pageSize, (page - 1) * pageSize);

  res.json({ rows, total: agg.total, totalSales: agg.totalSales, page, pageSize });
});

// GET /api/sales/export — same filters as /history (all matching rows), returns .xlsx
router.get("/export", async (req, res) => {
  const { where, params, orderBy } = buildHistoryQuery(req.query);
  const rows = db.prepare(`SELECT * FROM sales ${where} ${orderBy}`).all(...params);

  const buffer = await buildSalesExport(rows);

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const filename = `sales_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.xlsx`;

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
});

// POST /api/sales/clear-all — password-protected delete of all sales + backup
router.post("/clear-all", async (req, res) => {
  const { password } = req.body;
  const expected = getClearInventoryPassword();
  if (!password || password !== expected) {
    return res.status(401).json({ error: "Incorrect password" });
  }
  await backupDb();
  db.transaction(() => {
    db.prepare("DELETE FROM sale_items").run();
    db.prepare("DELETE FROM sales").run();
    db.prepare("DELETE FROM bill_counters").run();
    db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('sales', 'sale_items', 'bill_counters')").run();
  })();
  res.json({ success: true });
});

// GET /api/sales/:id — single sale with line items (must come after named routes)
router.get("/:id", (req, res) => {
  const sale = db.prepare("SELECT * FROM sales WHERE id = ?").get(req.params.id);
  if (!sale) return res.status(404).json({ error: "Not found" });
  const items = db.prepare("SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id").all(sale.id);
  res.json({ ...sale, items });
});

module.exports = router;
