const path = require("path");
const express = require("express");
const inventoryRoutes = require("./routes/inventory");
const salesRoutes = require("./routes/sales");
const settingsRoutes = require("./routes/settings");
const dashboardRoutes = require("./routes/dashboard");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
// Only reachable from this PC by default, so other devices on the shop Wi-Fi
// cannot read settings or delete data. Set HOST=0.0.0.0 to allow LAN access.
const HOST = process.env.HOST || "127.0.0.1";
const DIST = path.join(__dirname, "..", "frontend", "dist");

app.use(express.json({ limit: "10mb" }));

app.use("/api/inventory", inventoryRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Serve built frontend
app.use(express.static(DIST));
app.use((req, res) => res.sendFile(path.join(DIST, "index.html")));

app.listen(PORT, HOST, () => {
  console.log(`MedStore running at http://localhost:${PORT}`);
});
