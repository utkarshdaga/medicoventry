import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const norm = (p) => p.replace(/\\/g, "/");

// `vite build --mode demo` builds the public web demo into dist-demo/.
// The shop's real backend route files are bundled into the page and run on
// SQLite in WebAssembly; Node-only packages are swapped for browser stand-ins.
function webDemo() {
  const transportReal = norm(here("./src/lib/transport.js"));
  const transportDemo = here("./src/demo/transport.js");
  const backendDir = norm(here("../backend/"));

  return {
    name: "medstore-web-demo",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !source.includes("transport")) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved && norm(resolved.id) === transportReal ? transportDemo : null;
    },
    transform(code, id) {
      if (!norm(id).startsWith(backendDir) || norm(id).includes("/node_modules/")) return null;
      // Browser equivalents for the few Node globals the backend uses.
      return {
        code:
          "var __dirname = '/backend';\n" +
          code.replaceAll("process.env.MEDSTORE_DB", "undefined").replaceAll("Buffer.from(buffer)", "buffer"),
        map: null,
      };
    },
  };
}

export default defineConfig(({ mode }) => {
  const demo = mode === "demo";
  return {
    plugins: [react(), demo && webDemo()].filter(Boolean),
    // Relative asset paths so the demo works from any folder (GitHub Pages serves it at /medicoventry/).
    base: demo ? "./" : "/",
    resolve: demo
      ? {
          alias: {
            express: here("./src/demo/shims/express.cjs"),
            "better-sqlite3": here("./src/demo/shims/better-sqlite3.cjs"),
            multer: here("./src/demo/shims/multer.cjs"),
            fs: here("./src/demo/shims/fs.cjs"),
            path: here("./src/demo/shims/path.cjs"),
            // Browser build of the same Excel library the backend uses, from the
            // frontend's own node_modules (so the demo builds without backend deps).
            exceljs: here("./node_modules/exceljs/dist/exceljs.min.js"),
          },
        }
      : undefined,
    build: demo ? { outDir: "dist-demo", chunkSizeWarningLimit: 2000 } : undefined,
    server: {
      proxy: {
        "/api": {
          target: "http://127.0.0.1:5000",
          changeOrigin: true,
        },
      },
    },
  };
});
