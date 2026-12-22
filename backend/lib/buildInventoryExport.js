const ExcelJS = require("exceljs");

const COLUMNS = [
  { header: "Drug Code", key: "drug_code", width: 14 },
  { header: "Composition", key: "name", width: 28 },
  { header: "Category", key: "category", width: 12 },
  { header: "Supplier", key: "supplier", width: 20 },
  { header: "Barcode", key: "barcode", width: 24 },
  { header: "MRP", key: "mrp", width: 10 },
  { header: "Purchase Price", key: "purchase_price", width: 14 },
  { header: "Current Stock", key: "current_stock", width: 14 },
  { header: "Units", key: "units", width: 10 },
  { header: "Expiry Date", key: "expiry_date", width: 14 },
];

function toDisplayDate(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}-${m}-${y}`;
}

// Builds an .xlsx workbook from the given product rows (as currently shown
// in the inventory table, in the same order and columns) and returns the
// file as a Buffer.
async function buildInventoryExport(products) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Inventory");
  sheet.columns = COLUMNS;
  sheet.getRow(1).font = { bold: true };

  products.forEach((p) => {
    sheet.addRow({
      drug_code: p.drug_code || "",
      name: p.name || "",
      category: p.category || "",
      supplier: p.supplier || "",
      barcode: p.barcode || "",
      mrp: p.mrp,
      purchase_price: p.purchase_price,
      current_stock: p.current_stock,
      units: p.units ?? "",
      expiry_date: toDisplayDate(p.expiry_date),
    });
  });

  return workbook.xlsx.writeBuffer();
}

module.exports = { buildInventoryExport };
