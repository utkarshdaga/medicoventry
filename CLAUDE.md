# MedStore — Claude Context Brief

A pharmacy billing and inventory management desktop app built for Medicoventry.
Runs locally on Windows: single process, no internet required after setup.

---

## Architecture

```
Medicoventry/
├── backend/              # Node.js + Express 5 server
│   ├── server.js         # Entry point — serves API + built frontend
│   ├── db.js             # SQLite setup, schema, migrations
│   ├── routes/
│   │   ├── inventory.js  # /api/inventory
│   │   ├── sales.js      # /api/sales
│   │   ├── settings.js   # /api/settings
│   │   └── dashboard.js  # /api/dashboard (business overview)
│   ├── scripts/
│   │   ├── generateTemplate.js  # writes templates/inventory_template.xlsx
│   │   └── seedDemo.js          # fills a SEPARATE db with sample data (MEDSTORE_DB required)
│   │                            #   (data comes from lib/seedDemoData.js, shared with the web demo)
│   ├── lib/
│   │   ├── adminConfig.js      # reads admin password from DB
│   │   ├── backupDb.js         # creates timestamped .db backup before destructive ops
│   │   ├── upsertProduct.js    # add-or-update product logic (barcode/drug_code match)
│   │   ├── parseInventoryUpload.js  # parses .xlsx bulk import
│   │   ├── buildInventoryExport.js  # builds .xlsx for inventory export
│   │   └── buildSalesExport.js      # builds .xlsx for sales history export
│   ├── backups/          # auto-created; holds up to 10 rolling DB backups
│   ├── config/
│   │   └── admin.json    # legacy — password was here, now migrated to DB on first run
│   └── inventory.db      # SQLite database (ALL data lives here)
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # root — view routing (URL hash), storeSettings, todaySummary, toasts
│   │   ├── components/
│   │   │   ├── ui.jsx                 # shared design system: Button, Input, Field, Card, Modal, Sheet,
│   │   │   │                          #   CategoryBadge, StatusPill, Alert, EmptyState, PasswordConfirmModal
│   │   │   ├── SideNav.jsx            # collapsible left nav (store name, today's sales, theme)
│   │   │   ├── Dashboard.jsx          # KPIs, 30-day sales chart (recharts), mix, low stock, expiry, top sellers
│   │   │   ├── BillingCounter.jsx     # main billing/cart screen (F2 search, F9 generate)
│   │   │   ├── BillPreview.jsx        # shows generated bills, print button
│   │   │   ├── InventoryList.jsx      # inventory table: stat tiles, filters, inline edit, margin %
│   │   │   ├── SalesHistory.jsx       # paged sales table with date presets, export, delete-all
│   │   │   ├── SaleDetail.jsx         # single sale detail + reprint
│   │   │   ├── Settings.jsx           # store settings (password-gated, verified server-side)
│   │   │   ├── AddProductModal.jsx    # add product side panel (Sheet)
│   │   │   ├── EditableCell.jsx       # inline edit in inventory table
│   │   │   └── DisambiguationModal.jsx # shown when barcode matches multiple products (↑↓ Enter Esc)
│   │   ├── lib/api.js        # ALL backend calls go through api()/apiDownload() → transport()
│   │   ├── lib/transport.js  # desktop: transport = fetch. Swapped for demo/transport.js in the demo build
│   │   ├── demo/             # WEB DEMO ONLY: engine.js (sql.js + real backend routes) + shims/*.cjs
│   │   ├── components/DemoBanner.jsx  # "Live demo" bar + Reset (rendered only when IS_DEMO)
│   │   ├── lib/format.js     # inr(), dates, expiry helpers, LOW_STOCK_THRESHOLD, EXPIRY_WARN_DAYS
│   │   ├── hooks/useTheme.js
│   │   └── index.css     # theme tokens (brand = teal), global styles + print media query
│   └── dist/             # built output — served by Express in production
├── dist-win/             # staging folder for installer (gitignored)
│   ├── node.exe          # bundled Node.js runtime (copied from dev machine once)
│   ├── launcher.vbs      # silent launcher script
│   ├── backend/          # synced copy of backend/ (with node_modules, no db files)
│   └── frontend/dist/    # synced copy of built frontend
├── Start MedStore.bat    # launches backend, opens browser at localhost:5000
├── BuildInstaller.bat    # builds MedStore-Setup.exe (requires Inno Setup 6)
├── installer.iss         # Inno Setup script — installs to %LOCALAPPDATA%\MedStore\
└── launcher.vbs          # silent launcher: checks if running → open browser, else start server
```

---

## Running the App

**Production (normal use):**
```
Double-click: Start MedStore.bat
```
Starts `node backend/server.js` minimized, waits 2s, opens http://localhost:5000

**After any frontend code change:** run `npm run build` in `frontend/`, then restart via Start MedStore.bat.

**Server binding:** listens on `127.0.0.1` only (other devices on the shop Wi-Fi can't reach it). `HOST=0.0.0.0` / `PORT=…` env vars override.

**Testing with sample data (never touches the real DB):**
```
set MEDSTORE_DB=C:\path\to\demo.db && node backend/scripts/seedDemo.js
set MEDSTORE_DB=C:\path\to\demo.db && set PORT=5055 && node backend/server.js
```
Demo admin password is `demo1234`. `db.js` uses `MEDSTORE_DB` when set, else `backend/inventory.db`.

**Development mode (if you need hot reload):**
- Terminal 1: `cd backend && node server.js`
- Terminal 2: `cd frontend && npm run dev`
- Open http://localhost:5173 (Vite proxies /api/* to :5000)

---

## Web Demo (public, for the portfolio)

A static build of the same app for anyone to try: no server, no real data.

- Build: `cd frontend && npm run build:demo` → `frontend/dist-demo/`. Preview: `npm run preview:demo`.
- How it works: the demo build (`vite --mode demo`, see `vite.config.js`) bundles the **real** `backend/routes/*.js`
  into the page and runs them on SQLite compiled to WebAssembly (sql.js). Aliases swap `express`, `better-sqlite3`,
  `multer`, `fs`, `path` for small stand-ins in `frontend/src/demo/shims/`, and `exceljs` for its browser build.
  `src/lib/transport.js` is replaced by `src/demo/transport.js`, so `api()` calls the in-browser engine instead of `fetch`.
- Data: `backend/lib/seedDemoData.js` seeds on first visit (and again each new day, so "today" has sales), ~1.5s.
  Saved to IndexedDB (`medstore-demo`) after every change; the banner's Reset deletes it and reloads. Password `demo1234`.
- Opens on `#dashboard` (the shop opens on `#billing`). The desktop build contains none of this (same bundle size).
- Backend code must stay browser-safe for this to work: only use Node APIs through the shimmed modules; the demo
  plugin rewrites `process.env.MEDSTORE_DB`, `__dirname` and `Buffer.from(buffer)` in backend files. If you add a new
  route file, register it in `frontend/src/demo/engine.js` too. Run `npm run build:demo` after backend changes.
- Live at **https://utkarshdaga.github.io/medicoventry/** (GitHub Pages, `gh-pages` branch). To update it:
  `cd frontend && npm run deploy:demo` (builds, then `scripts/deployDemo.js` publishes `dist-demo/`). Pushing `main`
  does NOT redeploy. The demo build uses relative asset paths (`base: "./"`) so it works from a sub-folder.
  `frontend/vercel.json` is kept in case it moves to Vercel later (root directory `frontend/`).
- Git: repo https://github.com/utkarshdaga/medicoventry (public). `.gitignore` keeps `*.db`, `backend/backups/`,
  `backend/config/admin.json` and build output out of the repo — never commit real shop data or the admin password.
  Commits use the GitHub no-reply email (repo-local git config).

---

## Database

File: `backend/inventory.db` (SQLite, better-sqlite3, synchronous)

### Tables

**products**
- `id, name, category (PMBI|Private), supplier, drug_code, barcode, mrp, purchase_price, current_stock, units, expiry_date`

**sales**
- `id, sale_order_number, pmbi_bill_number, private_bill_number, customer_name, discount_type, discount_value, pmbi_subtotal, private_subtotal, discount_amount, grand_total, created_at`

**sale_items**
- `id, sale_id, product_id, product_name, category, mrp, overridden_price, quantity, line_total`

**bill_counters**
- `id, counter_type, period, last_number` — UNIQUE(counter_type, period)
- counter_type values: `sale_order` (per month), `pmbi_bill` (per day), `private_bill` (per day)

**store_settings**
- `key TEXT PRIMARY KEY, value TEXT`
- Keys: `store_name`, `store_address`, `pmbjp_reg_number`, `admin_password`

---

## Bill Number Formats

- Sale Order: `YYYYMM-NNNN` e.g. `202506-0001` (resets each month)
- PMBI Bill: `P-NNN` e.g. `P-001` (resets each day)
- Private Bill: `V-NNN` e.g. `V-001` (resets each day)

---

## API Routes

### /api/inventory
- `GET /` — list all products (optional `?search=`)
- `POST /` — add product (upserts if barcode+MRP or drug_code+MRP matches)
- `PUT /:id` — update product fields
- `DELETE /:id` — delete product
- `POST /upload` — bulk import from .xlsx (backs up DB first)
- `POST /export` — download .xlsx of given products
- `POST /clear-all` — password check → backup → delete all products

### /api/sales
- `GET /search?q=` — product lookup for billing (barcode exact → drug_code exact → fuzzy name)
- `POST /` — record sale, decrement stock, return bill numbers. Name/category/MRP are read from the DB (never trusted from the client); quantity must be an integer ≥ 1; discount capped (₹ ≤ subtotal, % ≤ 100).
- `GET /today-summary` — order count + total for today
- `GET /history` — filterable/sortable/paged (params: from, to, category, q, sortBy, sortDir, page, pageSize ≤ 500). Returns `{ rows, total, totalSales, page, pageSize }`
- `GET /export` — same filters as /history (all matching rows), returns .xlsx
- `GET /:id` — single sale with line items
- `POST /clear-all` — password check → backup → delete all sales + bill_counters

### /api/settings
- `GET /` — returns `{ storeName, storeAddress, pmbjpRegNumber, hasPassword }` — the password itself is never returned
- `POST /verify` — `{ password }` → 200 `{ ok: true }` or 401
- `PUT /` — requires `currentPassword` when a password is set; optional `newPassword` changes it

### /api/dashboard
- `GET /` — today/yesterday/month aggregates, month COGS + gross profit (at current purchase prices), 30-day daily PMBI/Private series, inventory value, low-stock (≤ 10) and expiring (≤ 90 days) lists + value buckets, top sellers

---

## Key Business Rules

1. **Products are PMBI or Private** — a sale can have items from both categories; they generate separate bills in the same transaction.
2. **Stock decrements on sale** — `POST /api/sales` runs inside a SQLite transaction: inserts sale, inserts sale_items, updates product stock.
3. **Discount applies to grand total only** — PMBI and private subtotals are stored undiscounted; `grand_total = pmbiSubtotal + privateSubtotal - discountAmount`.
4. **Grand total is rounded to nearest rupee** — `exactTotal = pmbiSubtotal + privateSubtotal - discountAmount`; `roundOff = Math.round(grandTotal) - exactTotal`. The stored `grand_total` is already rounded. `roundOff` is derived at display time, not stored.
5. **BillPreview fetches its own settings** — `BillPreview.jsx` does its own `GET /api/settings` on mount. Don't pass settings as props through the chain.
6. **Store name warning** — if `storeSettings.storeName` is empty, BillingCounter shows an amber banner with a "Go to Settings" link.
7. **Delete-all always backs up first** — both inventory clear-all and sales clear-all call `backupDb()` before any delete. Max 10 backups rolling.
8. **Sales clear-all resets bill counters** — deletes `bill_counters` rows and resets `sqlite_sequence` in the same transaction so numbering restarts from 1.
9. **Settings page is password-gated** — on mount, Settings.jsx fetches `hasPassword`; if true, shows a lock screen and checks the entered password with `POST /api/settings/verify`. Saving sends that password as `currentPassword`.
10. **Restocking keeps the existing expiry/purchase price** — upsertProduct only adds stock on a barcode/drug_code + MRP match (older strips with the earlier expiry are still on the shelf). Intentional; documented in the upload template.
11. **Colours have one meaning everywhere** — PMBI = blue (`#257de0`), Private = orange (`#f47230`) in badges and charts (validated with the dataviz palette checker); brand/accent = teal. Status (good/warning/critical) always pairs an icon + label.

---

## Security

- Admin password is stored in the `store_settings` table (key: `admin_password`).
- `backend/lib/adminConfig.js` reads it from DB — do not revert to reading from `config/admin.json`.
- `backend/config/admin.json` still exists for reference but is not authoritative.
- On first backend start after migration, `db.js` reads the JSON and inserts into DB if the key is absent.
- Do NOT log, print, or reveal the admin password to the user unprompted.

---

## Frontend State Flow

- `App.jsx` holds `storeSettings` and `todaySummary` at the top level.
- `todaySummary` refreshes every 60 seconds and on every completed sale.
- `storeSettings` refreshes when Settings saves (`onSaved` callback).
- Views are conditionally rendered (`{view === "x" && <Component />}`) — each view remounts and refetches on every navigation. This is intentional (always-fresh data); don't add caching unless there's a real performance complaint.
- The current view lives in the URL hash (`#dashboard`, `#billing`, `#inventory`, `#history`, `#settings`) so links and the Back button work. Default is `#billing`. F1 jumps to billing from anywhere.
- Window-level key listeners (modal Escape, picker ↑↓/Enter) are attached once via a ref holding the latest props, and on the next tick — otherwise the keypress that opened the overlay, or a parent re-render mid-keypress, swallows/duplicates keys.

---

## Inventory — Search and Sort

- **Search is JS-level** — `InventoryList.jsx` loads all products once on mount (no debounce delay). Typing in the search box filters the in-memory array via `useMemo`. No backend call per keystroke. The `GET /api/inventory?search=` query param still exists on the backend but the frontend no longer uses it for live search.
- **Sort uses `localeCompare` with `{ numeric: true }`** — handles natural sort for drug codes and all text fields. "1, 2, 10, 20, 100" sorts correctly instead of alphabetically ("1, 10, 100, 2, 20"). Numeric fields (mrp, purchase_price, current_stock, units) use numeric comparison directly.

---

## Billing Counter — Quantity and Override Price Inputs

- **Quantity field** stores the raw string value while the user types (allows clearing "1" to type a new number). `updateQuantity` stores the string; `commitQuantity` runs on blur and validates — empty or invalid resets to 1. `parseInt` is used for line total calculation and the sale payload.
- **Both quantity and override fields** have `onFocus` select-all so clicking into a field immediately selects the current value for easy overtyping.

---

## Print Styles — Thermal Printer (3-inch / 80mm)

`frontend/src/index.css` has a full `@media print` block optimised for 3-inch thermal printers.

**Page setup:**
```css
@page { size: 80mm auto; margin: 3mm 4mm; }
body { font-size: 11px !important; line-height: 1.4 !important; }
```
In Chrome print dialog → More settings → Paper size → set Custom to 80mm width.

**Key CSS classes used in print:**
- `.no-print` — `display: none !important` — hides screen-only UI (header bar, screen summary bar); toasts (`[data-sonner-toaster]`) are hidden too
- `.bill-print-summary` — hidden on screen (`hidden`), shown on print (`display: block !important`) — the combined summary section after both bill cards
- `.bill-separator` — hidden on screen, shown on print as a `1px dashed` horizontal rule between bills
- `.bill-row` — forced to `flex-direction: column` on print so bills stack vertically (not side-by-side)
- `.bill-card` — stripped of border, shadow, padding; `page-break-inside: avoid`
- `.bill-card *` — all children forced to `color: black`, `background: transparent`

Do not remove the `html { color-scheme: light !important; }` rule — it forces white background in dark mode during print.

---

## Dual-Bill Print Layout

`BillPreview.jsx` renders differently for single-bill vs dual-bill (both PMBI and Private in same sale).

**Structure:**
```
bill-preview-root
├── [no-print] screen header (Print button, New Sale button)
├── [no-print] screen summary bar (PMBI | Private | Discount | Round off | Grand Total)
└── bill-print-area
    ├── bill-row (flex-col on screen → col on print)
    │   ├── BillCard (PMBI) — shows exact Subtotal only in footer
    │   ├── bill-separator (hidden on screen, dashed line on print)
    │   └── BillCard (Private) — shows exact Subtotal only in footer
    └── bill-print-summary (hidden on screen, visible on print)
        ├── PMBI Subtotal
        ├── Private Subtotal
        ├── Discount (if any)
        ├── Round off (if any)
        └── GRAND TOTAL (bold, rounded ₹)
```

**Single-bill sales:** `hasBothBills = false` → no separator, no `bill-print-summary`; the single BillCard footer includes Discount + Round off + Grand Total directly.

**Dual-bill rounding rule:** Individual bill cards show only their exact subtotal. All math (discount, round-off, grand total) is in the `bill-print-summary` at the bottom. Never add per-bill rounding.

---

## Express 5 Gotcha

The backend uses **Express 5** with path-to-regexp v8. Bare `*` wildcards in routes (`app.get("*", ...)`) are NOT supported — they throw a `PathError`. The catch-all for client-side routing must use middleware form:
```js
app.use((req, res) => res.sendFile(path.join(DIST, "index.html")));
```

---

## Windows Installer (built)

Creates `MedStore-Setup.exe` — installs on any Windows PC with **no Node.js required** (Node is bundled).

**To build the installer:**
1. Install [Inno Setup 6](https://jrsoftware.org/isinfo.php) (free, one-time, on dev machine only)
2. Double-click `BuildInstaller.bat`
3. `MedStore-Setup.exe` appears in the project root (~100–150 MB, takes ~2 minutes to compress)

**What `BuildInstaller.bat` does (in order):**
1. Runs `npm run build` in `frontend/`
2. `robocopy`s backend source files → `dist-win/backend/` (excludes `*.db`, `*.db-shm`, `*.db-wal`, `backups/`, `node_modules/`)
3. If `dist-win/backend/node_modules/` is absent, runs `npm install --omit=dev` there
4. `robocopy /MIR`s `frontend/dist/` → `dist-win/frontend/dist/`
5. Copies `launcher.vbs` → `dist-win/`; copies `node.exe` from system Node if absent in `dist-win/`
6. Runs `ISCC.exe installer.iss` to produce `MedStore-Setup.exe`

**`dist-win/` staging folder:**
- Persistent — only updated by `BuildInstaller.bat`, never manually edited
- Contains `node.exe` (92 MB) — copied once from `C:\Program Files\nodejs\node.exe`
- Contains `backend/node_modules/` — production deps only (`--omit=dev`)
- Database (`inventory.db`) and `backups/` are excluded — created fresh on first run on the target PC

**On the target machine (installed PC):**
- Installs to `%LOCALAPPDATA%\MedStore\` — no admin rights needed
- Desktop + Start Menu shortcuts run `wscript.exe /b launcher.vbs`
- `launcher.vbs` checks if server is already running (`GET localhost:5000`); if yes, opens browser only; if no, starts `node.exe backend/server.js` silently then opens browser
- Node.js does NOT need to be installed on the target machine — the bundled `node.exe` is used directly
- After any code change on dev machine, rebuild by running `BuildInstaller.bat` again
