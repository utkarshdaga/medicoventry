// Browser stand-in for the bits of Node's path the backend touches.
const join = (...parts) => parts.filter(Boolean).join("/");
module.exports = { join, resolve: join };
