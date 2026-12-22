// Shared between the demo engine (ESM) and the backend shims (CommonJS):
// the live sql.js database and its prepared-statement cache.
module.exports = { sql: null, statements: new Map() };
