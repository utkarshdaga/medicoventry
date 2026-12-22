// The web demo's "server": the shop's real backend route files (backend/routes)
// running in the browser on SQLite compiled to WebAssembly (sql.js).
// Express, better-sqlite3, multer, fs and path are swapped for the small
// stand-ins in ./shims by vite.config.js (demo mode only).
//
// Data is seeded on first visit (and again each new day, so "today" is always
// populated) and saved to IndexedDB after every change.

import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import holder from "./shims/holder.cjs";
import { Response as RouteResponse } from "./shims/express.cjs";

const IDB_NAME = "medstore-demo";
const IDB_STORE = "kv";
const IDB_KEY = "db";

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ── IndexedDB (one key holding { day, bytes }) ─────────────────────────────

function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(IDB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(IDB_STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(IDB_STORE, mode);
      const req = fn(tx.objectStore(IDB_STORE));
      tx.oncomplete = () => {
        open.result.close();
        resolve(req.result);
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

let saveTimer;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // sql.js frees every prepared statement on export, so drop the cache first.
    holder.statements.forEach((s) => s.free());
    holder.statements.clear();
    const bytes = holder.sql.export();
    idb("readwrite", (store) => store.put({ day: localDay(), bytes }, IDB_KEY)).catch(() => {});
  }, 300);
}

// ── Boot ───────────────────────────────────────────────────────────────────

let routers;
let booting;

export function ready() {
  return (booting ??= boot());
}

async function boot() {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const saved = await idb("readonly", (store) => store.get(IDB_KEY)).catch(() => null);
  const restore = saved && saved.day === localDay();
  holder.sql = restore ? new SQL.Database(saved.bytes) : new SQL.Database();

  // db.js creates the schema; it must load after holder.sql is set.
  const db = cjs(await import("../../../backend/db.js"));
  if (!restore) {
    const { seedDemoData } = cjs(await import("../../../backend/lib/seedDemoData.js"));
    seedDemoData(db);
    scheduleSave();
  }

  const [inventory, sales, settings, dashboard] = await Promise.all([
    import("../../../backend/routes/inventory.js"),
    import("../../../backend/routes/sales.js"),
    import("../../../backend/routes/settings.js"),
    import("../../../backend/routes/dashboard.js"),
  ]);
  routers = {
    "/inventory": cjs(inventory),
    "/sales": cjs(sales),
    "/settings": cjs(settings),
    "/dashboard": cjs(dashboard),
  };
}

const cjs = (mod) => mod.default ?? mod;

// ── fetch() replacement ──────────────────────────────────────────────────────

export async function demoFetch(url, opts = {}) {
  await ready();
  const u = new URL(url, window.location.origin);
  const path = u.pathname.replace(/^\/api/, "");
  const method = (opts.method || "GET").toUpperCase();

  let body = {};
  let file;
  if (opts.body instanceof FormData) {
    const f = opts.body.get("file");
    if (f) file = { buffer: await f.arrayBuffer(), originalname: f.name, size: f.size };
  } else if (typeof opts.body === "string") {
    body = JSON.parse(opts.body);
  }

  const res = new RouteResponse();
  const mount = Object.keys(routers).find((p) => path === p || path.startsWith(`${p}/`));
  try {
    const handled =
      mount &&
      (await routers[mount].handle(
        { method, path: path.slice(mount.length) || "/", query: Object.fromEntries(u.searchParams), body, file, params: {} },
        res
      ));
    if (!handled) res.status(404).json({ error: "Not found" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }

  if (method !== "GET") scheduleSave();
  const noBody = res.statusCode === 204 || res.body === null;
  return new Response(noBody ? null : res.body, { status: res.statusCode, headers: res.headers });
}

// Wipes the visitor's changes and reloads with fresh sample data.
export async function resetDemo() {
  clearTimeout(saveTimer);
  await idb("readwrite", (store) => store.delete(IDB_KEY)).catch(() => {});
  window.location.reload();
}
