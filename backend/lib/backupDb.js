const fs = require("fs");
const path = require("path");
const db = require("../db");

const BACKUP_DIR = path.join(__dirname, "..", "backups");
const MAX_BACKUPS = 10;

async function backupDb() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const destPath = path.join(BACKUP_DIR, `inventory_${stamp}.db`);

  await db.backup(destPath);

  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith("inventory_") && f.endsWith(".db"))
    .sort();

  if (files.length > MAX_BACKUPS) {
    files.slice(0, files.length - MAX_BACKUPS).forEach((f) => {
      fs.unlinkSync(path.join(BACKUP_DIR, f));
    });
  }
}

module.exports = { backupDb };
