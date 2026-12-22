const ExcelJS = require("exceljs");

const COLUMNS = [
  { header: "Order #", key: "sale_order_number", width: 18 },
  { header: "Date", key: "created_at", width: 18 },
  { header: "Customer", key: "customer_name", width: 22 },
  { header: "PMBI Bill #", key: "pmbi_bill_number", width: 14 },
  { header: "Private Bill #", key: "private_bill_number", width: 16 },
  { header: "PMBI Total", key: "pmbi_subtotal", width: 14 },
  { header: "Private Total", key: "private_subtotal", width: 14 },
  { header: "Discount", key: "discount_amount", width: 12 },
  { header: "Grand Total", key: "grand_total", width: 14 },
];

function fmtDateTime(str) {
  if (!str) return "";
  const [datePart, timePart = "00:00"] = str.split(" ");
  const [y, m, d] = datePart.split("-");
  const [h, min] = (timePart || "00:00").split(":");
  return `${d}/${m}/${y} ${h}:${min}`;
}

async function buildSalesExport(sales) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sales History");
  sheet.columns = COLUMNS;

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  sales.forEach((s) => {
    sheet.addRow({
      sale_order_number: s.sale_order_number || "",
      created_at: fmtDateTime(s.created_at),
      customer_name: s.customer_name || "",
      pmbi_bill_number: s.pmbi_bill_number || "",
      private_bill_number: s.private_bill_number || "",
      pmbi_subtotal: s.pmbi_bill_number ? Number(s.pmbi_subtotal) : "",
      private_subtotal: s.private_bill_number ? Number(s.private_subtotal) : "",
      discount_amount: s.discount_amount > 0 ? Number(s.discount_amount) : "",
      grand_total: Number(s.grand_total),
    });
  });

  // Right-align numeric columns
  ["pmbi_subtotal", "private_subtotal", "discount_amount", "grand_total"].forEach((key) => {
    const col = sheet.getColumn(key);
    col.numFmt = '₹#,##0.00';
    col.alignment = { horizontal: "right" };
  });

  return workbook.xlsx.writeBuffer();
}

module.exports = { buildSalesExport };
