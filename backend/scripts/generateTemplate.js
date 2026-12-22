const path = require("path");
const ExcelJS = require("exceljs");

const OUTPUT_PATH = path.join(__dirname, "..", "..", "templates", "inventory_template.xlsx");

const COLUMNS = [
  { header: "Drug Code", key: "drug_code", width: 14, required: false },
  { header: "Composition", key: "name", width: 28, required: false },
  { header: "Category", key: "category", width: 12, required: true },
  { header: "Supplier", key: "supplier", width: 20, required: true },
  { header: "Barcode", key: "barcode", width: 24, required: false },
  { header: "MRP", key: "mrp", width: 10, required: true },
  { header: "Purchase Price", key: "purchase_price", width: 14, required: true },
  { header: "Quantity", key: "current_stock", width: 10, required: true },
  { header: "Units", key: "units", width: 10, required: false },
  { header: "Expiry Date", key: "expiry_date", width: 14, required: false },
];

async function main() {
  const workbook = new ExcelJS.Workbook();

  const sheet = workbook.addWorksheet("Inventory");
  sheet.columns = COLUMNS;

  const headerRow = sheet.getRow(1);
  COLUMNS.forEach((col, index) => {
    headerRow.getCell(index + 1).font = { bold: col.required };
  });

  sheet.addRow({
    drug_code: "412",
    name: "Paracetamol 500mg",
    category: "PMBI",
    supplier: "ABC Pharma",
    barcode: "8901234567890",
    mrp: 30,
    purchase_price: 15,
    current_stock: 100,
    units: 10,
    expiry_date: "31-12-2027",
  });

  const instructions = workbook.addWorksheet("Instructions");
  instructions.columns = [{ width: 18 }, { width: 90 }];
  instructions.addRows([
    ["Column", "Notes"],
    ["Drug Code", "Optional. Number for PMBI, medicine name for Private."],
    ["Composition", "Optional. Name of the medicine/item."],
    ["Category", 'Required. Must be exactly "PMBI" or "Private".'],
    ["Supplier", "Required."],
    ["Barcode", "Optional."],
    ["MRP", "Required. Number."],
    ["Purchase Price", "Required. Number."],
    ["Quantity", "Required. Number. Added to existing stock if matched, else used as the initial stock for a new SKU."],
    ["Units", "Optional. Number."],
    ["Expiry Date", "Optional. Format: DD-MM-YYYY (e.g. 31-12-2027)."],
    [],
    ["Matching rule", 'If a row\'s Barcode + MRP (or Drug Code + MRP, when Barcode is blank) matches an existing product, the Quantity is added to that product\'s stock and all other fields are left unchanged. Otherwise a new SKU/row is created using the values in that row.'],
  ]);
  instructions.getRow(1).font = { bold: true };

  await workbook.xlsx.writeFile(OUTPUT_PATH);
  console.log(`Template written to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
