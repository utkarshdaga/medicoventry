const ExcelJS = require("exceljs");

// Maps template header names (lowercased) to product fields.
const COLUMN_MAP = {
  "drug code": "drug_code",
  composition: "name",
  category: "category",
  supplier: "supplier",
  barcode: "barcode",
  mrp: "mrp",
  "purchase price": "purchase_price",
  quantity: "current_stock",
  "current stock": "current_stock",
  units: "units",
  "expiry date": "expiry_date",
};

const REQUIRED_FIELDS = ["name", "category", "supplier", "mrp", "purchase_price", "current_stock"];

// Human-readable label for each field (for error messages)
const FIELD_LABEL = {
  name: "Composition",
  category: "Category",
  supplier: "Supplier",
  mrp: "MRP",
  purchase_price: "Purchase Price",
  current_stock: "Quantity",
  drug_code: "Drug Code",
  barcode: "Barcode",
  units: "Units",
  expiry_date: "Expiry Date",
};

const VALID_CATEGORIES = { pmbi: "PMBI", private: "Private" };

function cellToString(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
    if (value.result !== undefined) return cellToString(value.result);
    if (value.text !== undefined) return cellToString(value.text);
  }
  return String(value).trim();
}

function cellToNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "object" && value.result !== undefined) {
    return cellToNumber(value.result);
  }
  const str = cellToString(value).replace(/,/g, "");
  if (str === "") return null;
  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}

function parseExpiryDate(value) {
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, "0");
    const d = String(value.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const str = cellToString(value);

  let m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const [, y, mo, d] = m;
    return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return null;
}

function normalizeRow(values) {
  const category = cellToString(values.category);
  if (!category) return { error: "Category is required" };
  const normalizedCategory = VALID_CATEGORIES[category.toLowerCase()];
  if (!normalizedCategory) {
    return { error: `Category must be "PMBI" or "Private" (got "${category}")` };
  }

  const supplier = cellToString(values.supplier);
  if (!supplier) return { error: "Supplier is required" };

  const mrp = cellToNumber(values.mrp);
  if (mrp === null) return { error: "MRP is required and must be a number" };

  const purchasePrice = cellToNumber(values.purchase_price);
  if (purchasePrice === null) {
    return { error: "Purchase Price is required and must be a number" };
  }

  const currentStock = cellToNumber(values.current_stock);
  if (currentStock === null) {
    return { error: "Quantity is required and must be a number" };
  }

  let units = null;
  if (cellToString(values.units) !== "") {
    units = cellToNumber(values.units);
    if (units === null) return { error: "Units must be a number" };
  }

  let expiryDate = null;
  if (cellToString(values.expiry_date) !== "") {
    expiryDate = parseExpiryDate(values.expiry_date);
    if (expiryDate === null) {
      return { error: "Expiry Date must be a valid date (DD-MM-YYYY)" };
    }
  }

  return {
    data: {
      name: cellToString(values.name),
      category: normalizedCategory,
      supplier,
      drug_code: cellToString(values.drug_code),
      barcode: cellToString(values.barcode),
      mrp,
      purchase_price: purchasePrice,
      current_stock: currentStock,
      units,
      expiry_date: expiryDate,
    },
  };
}

// Reads an uploaded .xlsx workbook and returns one entry per data row:
// { rowNumber, data, error } - data is the normalized product payload,
// error is a validation message if the row could not be parsed.
async function parseInventoryWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch (err) {
    throw new Error(
      "Could not read the file. Please upload a .xlsx file saved from the provided template."
    );
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("The file has no worksheets");

  const columnFields = {};
  const foundHeaders = [];
  const unrecognizedHeaders = [];

  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const raw = cellToString(cell.value);
    const header = raw.toLowerCase();
    foundHeaders.push(raw);
    if (COLUMN_MAP[header]) {
      columnFields[colNumber] = COLUMN_MAP[header];
    } else if (raw.trim()) {
      unrecognizedHeaders.push(raw);
    }
  });

  const mappedFields = new Set(Object.values(columnFields));
  const missingRequired = REQUIRED_FIELDS.filter((f) => !mappedFields.has(f));

  if (foundHeaders.length === 0) {
    throw new Error("Row 1 is empty — the first row must contain column headers.");
  }

  if (mappedFields.size === 0) {
    throw new Error(
      `No recognized column headers found.\n` +
      `Your file has: ${foundHeaders.map((h) => `"${h}"`).join(", ")}\n` +
      `Expected headers: ${Object.keys(COLUMN_MAP).map((h) => `"${h}"`).join(", ")}`
    );
  }

  if (missingRequired.length > 0) {
    const missing = missingRequired.map((f) => `"${FIELD_LABEL[f]}"`).join(", ");
    const found = [...mappedFields].map((f) => `"${FIELD_LABEL[f]}"`).join(", ");
    throw new Error(
      `Missing required columns: ${missing}\n` +
      `Columns found in your file: ${found || "none"}\n` +
      `Tip: Export the template from Inventory → Export Inventory to see the exact headers needed.`
    );
  }

  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;

    const values = {};
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const field = columnFields[colNumber];
      if (field) values[field] = cell.value;
    });

    const isEmpty = Object.values(values).every((v) => cellToString(v) === "");
    if (isEmpty) return;

    const { data, error } = normalizeRow(values);
    rows.push({ rowNumber, data, error });
  });

  return rows;
}

module.exports = { parseInventoryWorkbook };
