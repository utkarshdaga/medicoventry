const db = require("../db");

// Finds an existing product matching on (barcode + MRP), falling back to
// (drug_code + MRP), and either adds the entered stock to it or inserts a
// brand new row. Shared by the single Add Product flow and the bulk Excel
// upload flow so both use the same "primary key" rules.
function upsertProduct({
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
}) {
  const trimmedBarcode = (barcode || "").trim();
  const trimmedDrugCode = (drug_code || "").trim();
  const enteredStock = parseInt(current_stock, 10) || 0;
  const parsedMrp = parseFloat(mrp) || 0;

  let match = null;
  if (trimmedBarcode) {
    match = db
      .prepare("SELECT * FROM products WHERE barcode = ? AND barcode != '' AND mrp = ?")
      .get(trimmedBarcode, parsedMrp);
  }
  if (!match && trimmedDrugCode) {
    match = db
      .prepare("SELECT * FROM products WHERE drug_code = ? AND drug_code != '' AND mrp = ?")
      .get(trimmedDrugCode, parsedMrp);
  }

  if (match) {
    const newStock = match.current_stock + enteredStock;
    db.prepare("UPDATE products SET current_stock = ? WHERE id = ?").run(
      newStock,
      match.id
    );
    const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(match.id);
    return { product: updated, matched: true };
  }

  const result = db
    .prepare(
      `INSERT INTO products (name, category, supplier, drug_code, barcode, mrp, purchase_price, current_stock, units, expiry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      (name || "").trim(),
      category,
      supplier.trim(),
      trimmedDrugCode,
      trimmedBarcode,
      parsedMrp,
      parseFloat(purchase_price) || 0,
      enteredStock,
      units === undefined || units === null || units === "" ? null : parseInt(units, 10),
      expiry_date || null
    );

  const created = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(result.lastInsertRowid);

  return { product: created, matched: false };
}

module.exports = { upsertProduct };
