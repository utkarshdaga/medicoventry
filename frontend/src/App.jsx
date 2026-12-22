import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import SideNav from "./components/SideNav";
import Dashboard from "./components/Dashboard";
import BillingCounter from "./components/BillingCounter";
import InventoryList from "./components/InventoryList";
import SalesHistory from "./components/SalesHistory";
import Settings from "./components/Settings";
import DemoBanner from "./components/DemoBanner";
import useTheme from "./hooks/useTheme";
import { api } from "./lib/api";
import { IS_DEMO } from "./lib/transport";

const VIEWS = ["dashboard", "billing", "inventory", "history", "settings"];
// The shop opens on the billing counter; the web demo opens on the dashboard.
const DEFAULT_VIEW = IS_DEMO ? "dashboard" : "billing";
const viewFromHash = () => {
  const h = window.location.hash.replace("#", "");
  return VIEWS.includes(h) ? h : DEFAULT_VIEW;
};

export default function App() {
  const { theme, toggleTheme } = useTheme();
  // The current page lives in the URL hash (#inventory etc.) so links and the Back button work.
  const [view, setViewState] = useState(viewFromHash);
  const setView = useCallback((v) => {
    if (window.location.hash !== `#${v}`) window.location.hash = v;
    setViewState(v);
  }, []);

  useEffect(() => {
    const onHash = () => setViewState(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [todaySummary, setTodaySummary] = useState({ totalSales: 0, orderCount: 0 });
  const [storeSettings, setStoreSettings] = useState({ storeName: "", storeAddress: "", pmbjpRegNumber: "", hasPassword: false });

  const refreshTodaySummary = useCallback(async () => {
    try {
      setTodaySummary(await api("/sales/today-summary"));
    } catch {}
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      setStoreSettings(await api("/settings"));
    } catch {}
  }, []);

  useEffect(() => {
    refreshTodaySummary();
    refreshSettings();
    const interval = setInterval(refreshTodaySummary, 60000);
    return () => clearInterval(interval);
  }, [refreshTodaySummary, refreshSettings]);

  // F1 jumps to the billing counter from anywhere
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "F1") {
        e.preventDefault();
        setView("billing");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setView]);

  useEffect(() => {
    document.title = storeSettings.storeName ? `${storeSettings.storeName} · MedStore` : "MedStore";
  }, [storeSettings.storeName]);

  return (
    <div className="flex flex-col h-screen overflow-hidden app-layout bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      {IS_DEMO && <DemoBanner />}
      <div className="flex flex-1 min-h-0 overflow-hidden app-layout">
      <SideNav
        activeView={view}
        onNavigate={setView}
        todaySummary={todaySummary}
        theme={theme}
        onToggleTheme={toggleTheme}
        storeName={storeSettings.storeName}
      />
      <main className="flex-1 min-w-0 h-full overflow-y-auto main-content">
        {view === "dashboard" && <Dashboard theme={theme} onNavigate={setView} />}
        {view === "billing" && (
          <BillingCounter
            onSaleComplete={refreshTodaySummary}
            storeSettings={storeSettings}
            onGoToSettings={() => setView("settings")}
          />
        )}
        {view === "inventory" && <InventoryList />}
        {view === "history" && <SalesHistory />}
        {view === "settings" && <Settings onSaved={refreshSettings} />}
      </main>
      </div>
      <Toaster position="bottom-right" richColors closeButton theme={theme} />
    </div>
  );
}
