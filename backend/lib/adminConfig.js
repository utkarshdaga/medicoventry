const db = require("../db");

function getClearInventoryPassword() {
  const row = db.prepare("SELECT value FROM store_settings WHERE key = 'admin_password'").get();
  return row ? row.value : "";
}

module.exports = { getClearInventoryPassword };
