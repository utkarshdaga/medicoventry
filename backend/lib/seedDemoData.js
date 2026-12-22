// Fills an EMPTY database (schema already created by db.js) with realistic
// sample data: ~124 products and ~90 days of sales at ~150 bills/day, with
// consistent bill numbering. Dates are relative to `now`, so the dashboard
// always has a "today".
//
// Shared by scripts/seedDemo.js (a separate .db file) and the in-browser web
// demo, which runs this same file on SQLite compiled to WebAssembly.

function seedDemoData(db, now = new Date()) {
  // Deterministic random numbers so every seed looks the same
  let seed = 20260601;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const between = (a, b) => a + rand() * (b - a);
  const int = (a, b) => Math.floor(between(a, b + 1));
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const round2 = (x) => Math.round(x * 100) / 100;
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const sqlTime = (d) => `${isoDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  const TODAY = new Date(now);
  TODAY.setHours(0, 0, 0, 0);
  const addDays = (d, n) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };

  function expiryFor() {
    const r = rand();
    if (r < 0.04) return isoDate(addDays(TODAY, -int(5, 60))); // already expired
    if (r < 0.14) return isoDate(addDays(TODAY, int(5, 90))); // expiring soon
    return isoDate(addDays(TODAY, int(120, 760)));
  }

  function stockFor(popularity) {
    const r = rand();
    if (r < 0.05) return 0;
    if (r < 0.14) return int(1, 10);
    return int(20, 60) * popularity;
  }

  const insertProduct = db.prepare(
    `INSERT INTO products (name, category, supplier, drug_code, barcode, mrp, purchase_price, current_stock, units, expiry_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const products = [];
  db.transaction(() => {
    let drugCode = 101;
    MEDICINES.forEach(([name, pmbiMrp, privateMrp, popularity]) => {
      const units = Number((name.match(/\((\d+)\)/) || [])[1]) || null;
      if (pmbiMrp) {
        const mrp = pmbiMrp;
        const pp = round2(mrp * between(0.72, 0.8)); // PMBI retailer margin ~20%
        const barcode = `89012${pad(drugCode, 8)}`;
        const r = insertProduct.run(name, "PMBI", pick(PMBI_SUPPLIERS), String(drugCode), barcode, mrp, pp, stockFor(popularity), units, expiryFor());
        products.push({ id: r.lastInsertRowid, name, category: "PMBI", mrp, popularity: popularity + 1 });
        drugCode += int(1, 9);
      }
      if (privateMrp) {
        const mrp = privateMrp;
        const pp = round2(mrp * between(0.62, 0.78));
        const barcode = `89040${pad(int(10000000, 99999999), 8)}`;
        const r = insertProduct.run(name, "Private", pick(PRIVATE_SUPPLIERS), "", barcode, mrp, pp, stockFor(popularity), units, expiryFor());
        products.push({ id: r.lastInsertRowid, name, category: "Private", mrp, popularity });
      }
    });
  })();

  // Popularity-weighted picker
  const weighted = [];
  products.forEach((p) => {
    for (let i = 0; i < p.popularity * p.popularity; i++) weighted.push(p);
  });

  const insertSale = db.prepare(
    `INSERT INTO sales (sale_order_number, pmbi_bill_number, private_bill_number, customer_name, discount_type, discount_value,
                        pmbi_subtotal, private_subtotal, discount_amount, grand_total, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertItem = db.prepare(
    `INSERT INTO sale_items (sale_id, product_id, product_name, category, mrp, overridden_price, quantity, line_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const counters = {};
  const nextCounter = (type, period) => {
    const key = `${type}|${period}`;
    counters[key] = (counters[key] || 0) + 1;
    return counters[key];
  };

  const DAYS = 90;
  let saleCount = 0;

  db.transaction(() => {
    for (let dayOffset = DAYS - 1; dayOffset >= 0; dayOffset--) {
      const day = addDays(TODAY, -dayOffset);
      const isSunday = day.getDay() === 0;
      let bills = Math.round(between(135, 170) * (isSunday ? 0.6 : 1));
      if (dayOffset === 0) {
        // Today: only bills up to the current time of day
        const fraction = Math.min(1, Math.max(0, (now.getHours() + now.getMinutes() / 60 - 9) / 12.5));
        bills = Math.round(bills * fraction);
      }
      const times = Array.from({ length: bills }, () => 9 * 3600 + Math.floor(between(0, 12.5 * 3600))).sort((a, b) => a - b);
      const dateStr = isoDate(day);
      const monthStr = dateStr.slice(0, 7);

      times.forEach((secs) => {
        const at = new Date(day);
        at.setSeconds(secs);
        if (dayOffset === 0 && at > now) return;

        const lineCount = pick([1, 1, 2, 2, 2, 3, 3, 4, 5]);
        const lines = new Map();
        for (let i = 0; i < lineCount; i++) {
          const p = pick(weighted);
          const qty = pick([1, 1, 1, 2, 2, 3]);
          lines.set(p.id, { p, qty: (lines.get(p.id)?.qty || 0) + qty });
        }
        const items = [...lines.values()].map(({ p, qty }) => {
          const override = p.category === "Private" && rand() < 0.03 ? round2(p.mrp * 0.9) : null;
          const price = override ?? p.mrp;
          return { p, qty, override, lineTotal: round2(price * qty) };
        });
        const pmbiSubtotal = round2(items.filter((i) => i.p.category === "PMBI").reduce((s, i) => s + i.lineTotal, 0));
        const privateSubtotal = round2(items.filter((i) => i.p.category === "Private").reduce((s, i) => s + i.lineTotal, 0));
        const total = pmbiSubtotal + privateSubtotal;

        let discountType = null;
        let discountValue = 0;
        let discountAmount = 0;
        const r = rand();
        if (total > 300 && r < 0.12) {
          discountType = "percent";
          discountValue = pick([5, 10]);
          discountAmount = round2((total * discountValue) / 100);
        } else if (total > 150 && r < 0.2) {
          discountType = "amount";
          discountValue = pick([5, 10, 20]);
          discountAmount = discountValue;
        }
        const grandTotal = Math.round(Math.max(0, total - discountAmount));

        const orderNo = `${monthStr.replace("-", "")}-${pad(nextCounter("sale_order", monthStr), 4)}`;
        const pmbiNo = pmbiSubtotal > 0 ? `P-${pad(nextCounter("pmbi_bill", dateStr), 3)}` : null;
        const privateNo = privateSubtotal > 0 ? `V-${pad(nextCounter("private_bill", dateStr), 3)}` : null;
        const customer = rand() < 0.3 ? pick(CUSTOMERS) : null;

        const saleId = insertSale.run(orderNo, pmbiNo, privateNo, customer, discountType, discountValue, pmbiSubtotal, privateSubtotal, discountAmount, grandTotal, sqlTime(at)).lastInsertRowid;
        items.forEach((i) => insertItem.run(saleId, i.p.id, i.p.name, i.p.category, i.p.mrp, i.override, i.qty, i.lineTotal));
        saleCount += 1;
      });
    }

    const upsertCounter = db.prepare("INSERT INTO bill_counters (counter_type, period, last_number) VALUES (?, ?, ?)");
    Object.entries(counters).forEach(([key, n]) => {
      const [type, period] = key.split("|");
      upsertCounter.run(type, period, n);
    });

    const setSetting = db.prepare(
      "INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    );
    setSetting.run("store_name", "Medicoventry");
    setSetting.run("store_address", "Demo store — sample data");
    setSetting.run("pmbjp_reg_number", "PMBJP/DEMO/0001");
    setSetting.run("admin_password", DEMO_PASSWORD);
  })();

  return { products: products.length, sales: saleCount };
}

const DEMO_PASSWORD = "demo1234";

// [composition, PMBI MRP, private MRP (0 = PMBI only), popularity 1–5]
const MEDICINES = [
  ["Paracetamol 500mg Tablet (10)", 12, 22, 5], ["Paracetamol 650mg Tablet (15)", 18, 34, 5],
  ["Cetirizine 10mg Tablet (10)", 9, 24, 4], ["Levocetirizine 5mg Tablet (10)", 11, 48, 4],
  ["Azithromycin 500mg Tablet (3)", 42, 118, 4], ["Amoxicillin + Clavulanic Acid 625mg Tablet (6)", 68, 204, 4],
  ["Pantoprazole 40mg Tablet (15)", 22, 155, 5], ["Omeprazole 20mg Capsule (15)", 16, 78, 3],
  ["Rabeprazole 20mg Tablet (15)", 24, 168, 3], ["Domperidone 10mg Tablet (10)", 9, 38, 3],
  ["Ondansetron 4mg Tablet (10)", 14, 62, 3], ["Metformin 500mg Tablet (20)", 14, 36, 5],
  ["Metformin 1000mg SR Tablet (15)", 22, 72, 4], ["Glimepiride 2mg Tablet (15)", 18, 128, 4],
  ["Sitagliptin 100mg Tablet (10)", 70, 380, 3], ["Telmisartan 40mg Tablet (15)", 21, 142, 5],
  ["Amlodipine 5mg Tablet (15)", 10, 58, 5], ["Losartan 50mg Tablet (15)", 18, 96, 3],
  ["Atorvastatin 10mg Tablet (15)", 16, 112, 4], ["Rosuvastatin 10mg Tablet (15)", 26, 240, 4],
  ["Aspirin 75mg Tablet (14)", 6, 18, 3], ["Clopidogrel 75mg Tablet (15)", 24, 134, 3],
  ["Metoprolol 50mg ER Tablet (15)", 22, 118, 3], ["Thyroxine 50mcg Tablet (100)", 64, 155, 4],
  ["Vitamin D3 60000 IU Capsule (4)", 28, 132, 4], ["Calcium + Vitamin D3 Tablet (15)", 26, 118, 4],
  ["Multivitamin Tablet (15)", 30, 165, 3], ["Vitamin B Complex Capsule (10)", 12, 42, 3],
  ["Iron + Folic Acid Tablet (30)", 18, 92, 3], ["Diclofenac 50mg Tablet (10)", 8, 34, 3],
  ["Aceclofenac + Paracetamol Tablet (10)", 16, 76, 4], ["Ibuprofen 400mg Tablet (15)", 12, 30, 3],
  ["Montelukast + Levocetirizine Tablet (10)", 32, 182, 4], ["Salbutamol Inhaler 100mcg", 82, 155, 2],
  ["Cough Syrup (Dextromethorphan) 100ml", 38, 115, 3], ["ORS Powder Sachet (21g)", 8, 22, 4],
  ["Loperamide 2mg Tablet (10)", 7, 28, 2], ["Albendazole 400mg Tablet (1)", 7, 18, 2],
  ["Ciprofloxacin 500mg Tablet (10)", 22, 68, 3], ["Doxycycline 100mg Capsule (10)", 24, 86, 2],
  ["Fluconazole 150mg Tablet (1)", 8, 26, 2], ["Clotrimazole Cream 1% 15g", 22, 72, 3],
  ["Mupirocin Ointment 2% 5g", 42, 128, 2], ["Povidone Iodine Solution 100ml", 36, 98, 2],
  ["Ranitidine 150mg Tablet (30)", 18, 0, 2], ["Antacid Suspension 170ml", 40, 118, 3],
  ["Prednisolone 10mg Tablet (10)", 9, 24, 2], ["Methylcobalamin 1500mcg Tablet (10)", 26, 148, 3],
  ["Pregabalin 75mg Capsule (14)", 44, 238, 3], ["Gabapentin 300mg Tablet (10)", 38, 0, 2],
  ["Escitalopram 10mg Tablet (10)", 22, 112, 2], ["Alprazolam 0.25mg Tablet (10)", 8, 0, 2],
  ["Insulin Glargine 100IU/ml Pen", 0, 690, 2], ["Glucometer Test Strips (50)", 0, 899, 2],
  ["Digital Thermometer", 0, 249, 1], ["Hand Sanitizer 500ml", 0, 199, 2],
  ["Surgical Mask (Pack of 10)", 0, 99, 2], ["Crepe Bandage 10cm", 32, 96, 1],
  ["Cotton Roll 100g", 28, 58, 2], ["Sterile Gauze Swabs (10)", 0, 45, 1],
  ["Eye Drops (Carboxymethylcellulose) 10ml", 38, 168, 2], ["Moxifloxacin Eye Drops 5ml", 0, 145, 1],
  ["Baby Diaper Rash Cream 50g", 0, 185, 1], ["Sunscreen SPF 50 Lotion 50ml", 0, 425, 1],
  ["Protein Powder 200g", 0, 449, 1], ["Lactulose Solution 100ml", 0, 210, 1],
  ["Isabgol Husk 100g", 0, 145, 2], ["Telmisartan + Hydrochlorothiazide Tablet (15)", 28, 168, 3],
  ["Metformin + Glimepiride 1mg Tablet (15)", 24, 132, 4], ["Ferrous Ascorbate + Folic Acid Tablet (10)", 0, 128, 2],
];

const PMBI_SUPPLIERS = ["PMBI Warehouse — Gurugram", "PMBI Distributor — North Zone"];
const PRIVATE_SUPPLIERS = ["Shree Medical Agencies", "Ganesh Pharma Distributors", "City Drug House", "Sunrise Healthcare"];
const CUSTOMERS = ["Ramesh Kumar", "Sunita Devi", "Anil Sharma", "Priya Verma", "Mohd. Irfan", "Kavita Singh", "Rajesh Gupta", "Neha Jain", "Suresh Yadav", "Pooja Mehta", "Vikram Rao", "Fatima Begum"];

module.exports = { seedDemoData, DEMO_PASSWORD };
