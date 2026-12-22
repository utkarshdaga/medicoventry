const express = require("express");
const multer = require("multer");
const db = require("../db");
const { upsertProduct } = require("../lib/upsertProduct");
const { parseInventoryWorkbook } = require("../lib/parseInventoryUpload");
const { buildInventoryExport } = require("../lib/buildInventoryExport");
const { getClearInventoryPassword } = require("../lib/adminConfig");
const { backupDb } = require("../lib/backupDb");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const ALLOWED_FIELDS = [
  "name",
  "category",
  "supplier",
  "drug_code",
  "barcode",
  "mrp",
  "purchase_price",
  "current_stock",
  "units",
  "expiry_date",
];

// GET /api/inventory?search=...
router.get("/", (req, res) => {
  const { search } = req.query;

  let rows;
  if (search && search.trim() !== "") {
    const term = `%${search.trim()}%`;
    rows = db
      .prepare(
        `SELECT * FROM products
         WHERE name LIKE ? OR barcode LIKE ? OR drug_code LIKE ? OR supplier LIKE ?
         ORDER BY id DESC`
      )
      .all(term, term, term, term);
  } else {
    rows = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
  }

  res.json(rows);
});

// POST /api/inventory - add a new product, or if barcode + MRP (or drug code + MRP)
// matches an existing product, add the entered stock to that product instead
router.post("/", (req, res) => {
  const {
    name,
    category,
    supplier,
    drug_code,
    barcode,
    mrp,
    purchase_price,
    current_stock,
    units,
    expiry_date,
  } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }
  if (!["PMBI", "Private"].includes(category)) {
    return res.status(400).json({ error: "Category must be PMBI or Private" });
  }
  if (!supplier || !supplier.trim()) {
    return res.status(400).json({ error: "Supplier is required" });
  }
  if (mrp === undefined || mrp === null || mrp === "") {
    return res.status(400).json({ error: "MRP is required" });
  }
  if (purchase_price === undefined || purchase_price === null || purchase_price === "") {
    return res.status(400).json({ error: "Purchase price is required" });
  }
  if (current_stock === undefined || current_stock === null || current_stock === "") {
    return res.status(400).json({ error: "Current stock is required" });
  }

  const { product, matched } = upsertProduct({
    name,
    category,
    supplier,
    drug_code,
    barcode,
    mrp,
    purchase_price,
    current_stock,
    units,
    expiry_date,
  });

  res.status(matched ? 200 : 201).json({ product, matched });
});

// POST /api/inventory/upload - bulk import products from an .xlsx file
router.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  await backupDb();

  let rows;
  try {
    rows = await parseInventoryWorkbook(req.file.buffer);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  if (rows.length === 0) {
    return res.status(400).json({ error: "The file has no data rows" });
  }

  let added = 0;
  let updated = 0;
  const errors = [];

  const runAll = db.transaction(() => {
    rows.forEach(({ rowNumber, data, error }) => {
      if (error) {
        errors.push({ row: rowNumber, message: error });
        return;
      }

      const { matched } = upsertProduct(data);
      if (matched) updated += 1;
      else added += 1;
    });
  });

  runAll();

  res.json({ totalRows: rows.length, added, updated, errors });
});

// POST /api/inventory/export - export the given product rows to .xlsx,
// in the same column order as the inventory table
router.post("/export", async (req, res) => {
  const products = Array.isArray(req.body.products) ? req.body.products : [];

  const buffer = await buildInventoryExport(products);

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="inventory_export.xlsx"`
  );
  res.send(Buffer.from(buffer));
});

// POST /api/inventory/clear-all - delete all products after password check
router.post("/clear-all", async (req, res) => {
  const { password } = req.body;

  let expected;
  try {
    expected = getClearInventoryPassword();
  } catch (err) {
    return res.status(500).json({ error: "Admin password is not configured" });
  }

  if (!password || password !== expected) {
    return res.status(401).json({ error: "Incorrect password" });
  }

  await backupDb();

  db.prepare("DELETE FROM products").run();
  db.prepare("DELETE FROM sqlite_sequence WHERE name = 'products'").run();

  res.json({ success: true });
});

// PUT /api/inventory/:id - update one or more fields of a product
router.put("/:id", (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const fields = Object.keys(updates).filter((key) =>
    ALLOWED_FIELDS.includes(key)
  );

  if (fields.length === 0) {
    return res.status(400).json({ error: "No valid fields to update" });
  }

  const setClause = fields.map((field) => `${field} = ?`).join(", ");
  const values = fields.map((field) => updates[field]);

  const result = db
    .prepare(`UPDATE products SET ${setClause} WHERE id = ?`)
    .run(...values, id);

  if (result.changes === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  res.json(updated);
});

// DELETE /api/inventory/:id
router.delete("/:id", (req, res) => {
  const { id } = req.params;
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: "Product not found" });
  }

  res.status(204).end();
});

module.exports = router;
