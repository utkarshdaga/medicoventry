// Browser stand-in for better-sqlite3, backed by sql.js (SQLite compiled to
// WebAssembly). Implements only the parts of the API the backend uses:
// prepare().get/all/run, exec, transaction, pragma, backup.
//
// The real sql.js database is set by demo/engine.js before any backend
// module loads (holder.sql).

const holder = require("./holder.cjs");

const clean = (params) => params.map((p) => (p === undefined ? null : typeof p === "boolean" ? Number(p) : p));

function cached(sql) {
  let stmt = holder.statements.get(sql);
  if (!stmt) {
    stmt = holder.sql.prepare(sql);
    holder.statements.set(sql, stmt);
  }
  return stmt;
}

class Statement {
  constructor(sql) {
    this.sql = sql;
  }
  get(...params) {
    const stmt = cached(this.sql);
    try {
      stmt.bind(clean(params));
      return stmt.step() ? stmt.getAsObject() : undefined;
    } finally {
      stmt.reset();
    }
  }
  all(...params) {
    const stmt = cached(this.sql);
    const rows = [];
    try {
      stmt.bind(clean(params));
      while (stmt.step()) rows.push(stmt.getAsObject());
    } finally {
      stmt.reset();
    }
    return rows;
  }
  run(...params) {
    const stmt = cached(this.sql);
    try {
      stmt.run(clean(params));
    } finally {
      stmt.reset();
    }
    const changes = holder.sql.getRowsModified();
    const idStmt = cached("SELECT last_insert_rowid() AS id");
    idStmt.step();
    const lastInsertRowid = idStmt.getAsObject().id;
    idStmt.reset();
    return { changes, lastInsertRowid };
  }
}

class Database {
  constructor() {
    if (!holder.sql) throw new Error("Demo database is not ready");
    this.depth = 0;
  }
  prepare(sql) {
    return new Statement(sql);
  }
  exec(sql) {
    holder.sql.exec(sql);
    return this;
  }
  pragma() {
    return undefined; // journal_mode etc. mean nothing in memory
  }
  async backup() {
    // Real app: timestamped .db copy. Demo: "Reset demo" restores everything.
  }
  transaction(fn) {
    return (...args) => {
      const outer = this.depth === 0;
      const savepoint = `sp${this.depth}`;
      holder.sql.exec(outer ? "BEGIN" : `SAVEPOINT ${savepoint}`);
      this.depth += 1;
      try {
        const result = fn(...args);
        this.depth -= 1;
        holder.sql.exec(outer ? "COMMIT" : `RELEASE ${savepoint}`);
        return result;
      } catch (err) {
        this.depth -= 1;
        holder.sql.exec(outer ? "ROLLBACK" : `ROLLBACK TO ${savepoint}`);
        throw err;
      }
    };
  }
}

module.exports = Database;
