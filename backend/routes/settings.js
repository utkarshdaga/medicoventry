const express = require("express");
const db = require("../db");
const { getClearInventoryPassword } = require("../lib/adminConfig");

const router = express.Router();

const upsert = db.prepare(`
  INSERT INTO store_settings (key, value) VALUES (?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value
`);

// The admin password itself is never sent to the browser — only whether one is set.
function getPublic() {
  const rows = db.prepare("SELECT key, value FROM store_settings").all();
  const m = {};
  rows.forEach((r) => { m[r.key] = r.value; });
  return {
    storeName: m.store_name || "",
    storeAddress: m.store_address || "",
    pmbjpRegNumber: m.pmbjp_reg_number || "",
    hasPassword: !!m.admin_password,
  };
}

function passwordOk(candidate) {
  const expected = getClearInventoryPassword();
  return !expected || candidate === expected;
}

// GET /api/settings
router.get("/", (req, res) => {
  res.json(getPublic());
});

// POST /api/settings/verify — { password } → { ok }
router.post("/verify", (req, res) => {
  const { password } = req.body || {};
  if (!passwordOk(password)) return res.status(401).json({ ok: false, error: "Incorrect password" });
  res.json({ ok: true });
});

// PUT /api/settings — requires { currentPassword } when an admin password is set.
// Send { newPassword } to change the admin password; omit it to keep the current one.
router.put("/", (req, res) => {
  const { storeName, storeAddress, pmbjpRegNumber, newPassword, currentPassword } = req.body || {};
  if (!passwordOk(currentPassword)) {
    return res.status(401).json({ error: "Incorrect admin password" });
  }
  db.transaction(() => {
    if (storeName !== undefined) upsert.run("store_name", String(storeName));
    if (storeAddress !== undefined) upsert.run("store_address", String(storeAddress));
    if (pmbjpRegNumber !== undefined) upsert.run("pmbjp_reg_number", String(pmbjpRegNumber));
    if (newPassword !== undefined && newPassword !== null && newPassword !== "") {
      upsert.run("admin_password", String(newPassword));
    }
  })();
  res.json(getPublic());
});

module.exports = router;
