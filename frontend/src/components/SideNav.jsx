import { useState } from "react";
import {
  History,
  LayoutDashboard,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ReceiptText,
  Settings,
  Sun,
} from "lucide-react";
import { cx } from "./ui";
import { inr } from "../lib/format";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "billing", label: "Billing", Icon: ReceiptText, hint: "F1" },
  { id: "inventory", label: "Inventory", Icon: Package },
  { id: "history", label: "Sales History", Icon: History },
  { id: "settings", label: "Settings", Icon: Settings },
];

export default function SideNav({ activeView, onNavigate, todaySummary, theme, onToggleTheme, storeName }) {
  // Narrow screens (e.g. a phone opening the web demo) start with icons only.
  const [collapsed, setCollapsed] = useState(
    () => window.innerWidth < 768 || localStorage.getItem("navCollapsed") === "1"
  );
  const isDark = theme === "dark";

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem("navCollapsed", c ? "0" : "1");
      return !c;
    });
  };

  return (
    <aside
      className={cx(
        "no-print shrink-0 flex flex-col h-full bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transition-[width] duration-200",
        collapsed ? "w-16" : "w-60"
      )}
    >
      {/* Brand */}
      <div className={cx("flex items-center gap-2.5 h-16 border-b border-gray-100 dark:border-gray-800", collapsed ? "justify-center" : "px-4")}>
        <div className="w-8 h-8 shrink-0 rounded-lg bg-brand-600 flex items-center justify-center shadow-sm">
          <Plus className="w-5 h-5 text-white" strokeWidth={3} />
        </div>
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{storeName || "MedStore"}</div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400">Pharmacy billing & stock</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, Icon, hint }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              title={collapsed ? label : undefined}
              className={cx(
                "group w-full flex items-center gap-3 h-9 rounded-lg text-sm transition-colors",
                collapsed ? "justify-center" : "px-2.5",
                active
                  ? "bg-brand-50 text-brand-800 font-semibold dark:bg-brand-500/10 dark:text-brand-300"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
              )}
            >
              <Icon className={cx("w-[18px] h-[18px] shrink-0", active ? "text-brand-600 dark:text-brand-400" : "")} />
              {!collapsed && <span className="flex-1 text-left truncate">{label}</span>}
              {!collapsed && hint && (
                <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 opacity-0 group-hover:opacity-100">{hint}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Today's summary */}
      {!collapsed && (
        <div className="mx-3 mb-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 px-3.5 py-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Today's sales</div>
          <div className="mt-1 text-lg font-semibold text-gray-900 dark:text-gray-100 tabular">{inr(todaySummary.totalSales, 0)}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {todaySummary.orderCount} bill{todaySummary.orderCount !== 1 ? "s" : ""}
          </div>
        </div>
      )}

      {/* Footer controls */}
      <div className={cx("flex border-t border-gray-100 dark:border-gray-800 p-2 gap-1", collapsed ? "flex-col items-center" : "")}>
        <button
          onClick={onToggleTheme}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className={cx(
            "flex items-center gap-2 h-8 rounded-lg text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100",
            collapsed ? "w-8 justify-center" : "flex-1 px-2.5"
          )}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {!collapsed && (isDark ? "Light mode" : "Dark mode")}
        </button>
        <button
          onClick={toggleCollapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
}
