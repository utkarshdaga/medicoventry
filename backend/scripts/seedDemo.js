// Fills a SEPARATE database with realistic sample data for demos and screenshots.
//
//   MEDSTORE_DB=path\to\demo.db node scripts/seedDemo.js
//
// Refuses to run against the real backend/inventory.db.
// The data itself comes from lib/seedDemoData.js (also used by the web demo).

const path = require("path");
const fs = require("fs");

const target = process.env.MEDSTORE_DB;
const realDb = path.join(__dirname, "..", "inventory.db");
if (!target || path.resolve(target) === path.resolve(realDb)) {
  console.error("Set MEDSTORE_DB to a separate file. This script never touches the real inventory.db.");
  process.exit(1);
}
for (const ext of ["", "-wal", "-shm"]) {
  if (fs.existsSync(target + ext)) fs.unlinkSync(target + ext);
}

const db = require("../db");
const { seedDemoData } = require("../lib/seedDemoData");

const { products, sales } = seedDemoData(db);
console.log(`Seeded ${products} products and ${sales} sales into ${target}`);
