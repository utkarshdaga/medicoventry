import{n as e,r as t}from"./index-nHg904cG.js";var n=t(((e,t)=>{var n=(...e)=>e.filter(Boolean).join(`/`);t.exports={join:n,resolve:n}})),r=t(((t,n)=>{var r=e(),i=e=>e.map(e=>e===void 0?null:typeof e==`boolean`?Number(e):e);function a(e){let t=r.statements.get(e);return t||(t=r.sql.prepare(e),r.statements.set(e,t)),t}var o=class{constructor(e){this.sql=e}get(...e){let t=a(this.sql);try{return t.bind(i(e)),t.step()?t.getAsObject():void 0}finally{t.reset()}}all(...e){let t=a(this.sql),n=[];try{for(t.bind(i(e));t.step();)n.push(t.getAsObject())}finally{t.reset()}return n}run(...e){let t=a(this.sql);try{t.run(i(e))}finally{t.reset()}let n=r.sql.getRowsModified(),o=a(`SELECT last_insert_rowid() AS id`);o.step();let s=o.getAsObject().id;return o.reset(),{changes:n,lastInsertRowid:s}}};n.exports=class{constructor(){if(!r.sql)throw Error(`Demo database is not ready`);this.depth=0}prepare(e){return new o(e)}exec(e){return r.sql.exec(e),this}pragma(){}async backup(){}transaction(e){return(...t)=>{let n=this.depth===0,i=`sp${this.depth}`;r.sql.exec(n?`BEGIN`:`SAVEPOINT ${i}`),this.depth+=1;try{let a=e(...t);return--this.depth,r.sql.exec(n?`COMMIT`:`RELEASE ${i}`),a}catch(e){throw--this.depth,r.sql.exec(n?`ROLLBACK`:`ROLLBACK TO ${i}`),e}}}}})),i=t(((e,t)=>{t.exports={existsSync:()=>!0,mkdirSync:()=>{},readdirSync:()=>[],unlinkSync:()=>{},readFileSync:()=>{throw Error(`No file system in the browser demo`)}}})),a=t(((e,t)=>{var a=`/backend`,o=n(),s=new(r())(o.join(a,`inventory.db`));if(s.pragma(`journal_mode = WAL`),s.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('PMBI', 'Private')),
    supplier TEXT NOT NULL,
    drug_code TEXT,
    barcode TEXT,
    mrp REAL NOT NULL,
    purchase_price REAL NOT NULL,
    current_stock INTEGER NOT NULL DEFAULT 0,
    units INTEGER,
    expiry_date TEXT
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_order_number TEXT NOT NULL,
    pmbi_bill_number TEXT,
    private_bill_number TEXT,
    customer_name TEXT,
    discount_type TEXT CHECK (discount_type IN ('amount', 'percent')),
    discount_value REAL DEFAULT 0,
    pmbi_subtotal REAL NOT NULL DEFAULT 0,
    private_subtotal REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL REFERENCES sales(id),
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    mrp REAL NOT NULL,
    overridden_price REAL,
    quantity INTEGER NOT NULL,
    line_total REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bill_counters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    counter_type TEXT NOT NULL,
    period TEXT NOT NULL,
    last_number INTEGER NOT NULL DEFAULT 0,
    UNIQUE(counter_type, period)
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );
`),!s.prepare(`SELECT value FROM store_settings WHERE key = 'admin_password'`).get()){let e=``;try{let t=i();e=JSON.parse(t.readFileSync(o.join(a,`config`,`admin.json`),`utf-8`)).clearInventoryPassword||``}catch{}s.prepare(`INSERT INTO store_settings (key, value) VALUES ('admin_password', ?)`).run(e)}s.prepare(`PRAGMA table_info(products)`).all().some(e=>e.name===`units`)||s.exec(`ALTER TABLE products ADD COLUMN units INTEGER`),t.exports=s}));export default a();export{i as n,n as r,a as t};