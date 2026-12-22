// Demo-build replacement for src/lib/transport.js (see vite.config.js).
export const IS_DEMO = true;
export { demoFetch as transport, ready, resetDemo } from "./engine.js";
