import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Receipt, Search, Trash2 } from "lucide-react";
import SaleDetail from "./SaleDetail";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingBlock,
  PageHeader,
  PasswordConfirmModal,
  Select,
  cx,
  inputClass,
} from "./ui";
import { api, apiDownload } from "../lib/api";
import { fmtDate, fmtTime, inr, num, todayISO } from "../lib/format";

const PAGE_SIZE = 50;

const COLS = [
  { key: "sale_order_number", label: "Order #" },
  { key: "created_at", label: "Date & time" },
  { key: "customer_name", label: "Customer" },
  { key: "pmbi_bill_number", label: "PMBI bill" },
  { key: "private_bill_number", label: "Private bill" },
  { key: "pmbi_subtotal", label: "PMBI", align: "right" },
  { key: "private_subtotal", label: "Private", align: "right" },
  { key: "discount_amount", label: "Discount", align: "right" },
  { key: "grand_total", label: "Total", align: "right" },
];

function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const pad = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const PRESETS = [
  { id: "today", label: "Today", range: () => [todayISO(), todayISO()] },
  { id: "7d", label: "7 days", range: () => [isoDaysAgo(6), todayISO()] },
  { id: "30d", label: "30 days", range: () => [isoDaysAgo(29), todayISO()] },
  { id: "month", label: "This month", range: () => [todayISO().slice(0, 8) + "01", todayISO()] },
  { id: "all", label: "All time", range: () => ["", ""] },
];

const dash = <span className="text-gray-300 dark:text-gray-600">—</span>;

export default function SalesHistory() {
  const [page, setPage] = useState(1);
  // Every filter setter also returns to page 1
  const withReset = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const [fromDate, setFromDateRaw] = useState("");
  const [toDate, setToDateRaw] = useState("");
  const [category, setCategoryRaw] = useState("All");
  const [searchQ, setSearchQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [sortBy, setSortByRaw] = useState("created_at");
  const [sortDir, setSortDirRaw] = useState("desc");
  const setFromDate = withReset(setFromDateRaw);
  const setToDate = withReset(setToDateRaw);
  const setCategory = withReset(setCategoryRaw);
  const setSortBy = withReset(setSortByRaw);
  const setSortDir = withReset(setSortDirRaw);
  const [data, setData] = useState({ rows: [], total: 0, totalSales: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSaleId, setSelectedSaleId] = useState(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchQ);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQ]);

  const buildParams = () => {
    const params = new URLSearchParams({ sortBy, sortDir });
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    if (category !== "All") params.set("category", category);
    if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
    return params;
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const params = buildParams();
    params.set("page", page);
    params.set("pageSize", PAGE_SIZE);
    api(`/sales/history?${params}`)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, category, debouncedQ, sortBy, sortDir, page, reloadKey]);

  const handleClearAllConfirm = async (password) => {
    await api("/sales/clear-all", { method: "POST", body: { password } });
    setShowClearModal(false);
    setReloadKey((k) => k + 1);
    toast.success("Sales history deleted. Bill numbering restarts from 1.");
  };

  const handleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleExport = async () => {
    try {
      await apiDownload(`/sales/export?${buildParams()}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const applyPreset = (preset) => {
    const [f, t] = preset.range();
    setFromDate(f);
    setToDate(t);
  };
  const activePreset = PRESETS.find((p) => {
    const [f, t] = p.range();
    return f === fromDate && t === toDate;
  })?.id;

  const hasFilters = fromDate || toDate || category !== "All" || searchQ;
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const avgBill = data.total ? data.totalSales / data.total : 0;

  if (selectedSaleId) {
    return <SaleDetail saleId={selectedSaleId} onBack={() => setSelectedSaleId(null)} />;
  }

  return (
    <div className="h-full flex flex-col p-5 overflow-hidden">
      <PageHeader
        title="Sales history"
        description="Every order with its PMBI and Private bills. Click a row to view or reprint."
        actions={
          <>
            <Button icon={Download} onClick={handleExport} disabled={data.total === 0 || loading}>
              Export Excel
            </Button>
            <Button variant="ghost" icon={Trash2} className="text-gray-500 hover:text-red-600" onClick={() => setShowClearModal(true)}>
              Delete all
            </Button>
          </>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-3 shrink-0">
        <div className="flex gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800/70">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className={cx(
                "px-3 h-8 rounded-md text-sm font-medium transition-colors",
                activePreset === p.id
                  ? "bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 shadow-sm"
                  : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-40">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputClass} aria-label="From date" />
          </div>
          <span className="text-xs text-gray-400">to</span>
          <div className="w-40">
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={inputClass} aria-label="To date" />
          </div>
        </div>
        <div className="w-44">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All bills</option>
            <option value="PMBI">Has PMBI bill</option>
            <option value="Private">Has Private bill</option>
          </Select>
        </div>
        <div className="flex-1 min-w-[220px]">
          <Input icon={Search} value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Customer name or order #…" />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFromDate("");
              setToDate("");
              setCategory("All");
              setSearchQ("");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {/* Totals for the current filter */}
      <div className="flex flex-wrap gap-x-8 gap-y-1 mb-3 text-sm shrink-0">
        <span className="text-gray-500 dark:text-gray-400">
          Orders <strong className="ml-1 text-gray-900 dark:text-gray-100 tabular">{num(data.total)}</strong>
        </span>
        <span className="text-gray-500 dark:text-gray-400">
          Revenue <strong className="ml-1 text-gray-900 dark:text-gray-100 tabular">{inr(data.totalSales, 0)}</strong>
        </span>
        <span className="text-gray-500 dark:text-gray-400">
          Average bill <strong className="ml-1 text-gray-900 dark:text-gray-100 tabular">{inr(avgBill, 0)}</strong>
        </span>
      </div>

      {error && <Alert className="mb-3">{error}</Alert>}

      <Card className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          {loading && data.rows.length === 0 ? (
            <LoadingBlock label="Loading sales…" />
          ) : data.rows.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={hasFilters ? "No sales match these filters" : "No sales yet"}
              description={hasFilters ? "Try a wider date range or clear the filters." : "Bills you generate at the billing counter appear here."}
            />
          ) : (
            <table className={cx("w-full text-sm border-separate border-spacing-0", loading && "opacity-60")}>
              <thead>
                <tr>
                  {COLS.map(({ key, label, align }) => (
                    <th
                      key={key}
                      onClick={() => handleSort(key)}
                      className={cx(
                        "sticky top-0 z-10 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-gray-400 cursor-pointer select-none whitespace-nowrap hover:text-gray-900 dark:hover:text-gray-100",
                        align === "right" ? "text-right" : "text-left",
                        sortBy === key && "text-gray-900 dark:text-gray-100"
                      )}
                    >
                      <span className={cx("inline-flex items-center gap-1", align === "right" && "flex-row-reverse")}>
                        {label}
                        {sortBy === key &&
                          (sortDir === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-brand-600" /> : <ArrowDown className="w-3.5 h-3.5 text-brand-600" />)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((sale) => (
                  <tr
                    key={sale.id}
                    onClick={() => setSelectedSaleId(sale.id)}
                    className="cursor-pointer hover:bg-brand-50/50 dark:hover:bg-brand-500/5 [&>td]:border-b [&>td]:border-gray-100 dark:[&>td]:border-gray-800"
                  >
                    <td className="px-4 py-2.5 font-medium tabular">{sale.sale_order_number}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-gray-600 dark:text-gray-400 tabular">
                      {fmtDate(sale.created_at)} <span className="text-gray-400 dark:text-gray-500">{fmtTime(sale.created_at)}</span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300 max-w-[200px] truncate">{sale.customer_name || dash}</td>
                    <td className="px-4 py-2.5 tabular">
                      {sale.pmbi_bill_number ? <span className="text-blue-700 dark:text-blue-300 font-medium">{sale.pmbi_bill_number}</span> : dash}
                    </td>
                    <td className="px-4 py-2.5 tabular">
                      {sale.private_bill_number ? <span className="text-orange-700 dark:text-orange-300 font-medium">{sale.private_bill_number}</span> : dash}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular text-gray-600 dark:text-gray-400">
                      {sale.pmbi_bill_number ? inr(sale.pmbi_subtotal) : dash}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular text-gray-600 dark:text-gray-400">
                      {sale.private_bill_number ? inr(sale.private_subtotal) : dash}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular text-gray-600 dark:text-gray-400">
                      {sale.discount_amount > 0 ? `−${inr(sale.discount_amount)}` : dash}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular">{inr(sale.grand_total, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data.total > 0 && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 shrink-0">
            <span className="tabular">
              Showing {num((page - 1) * PAGE_SIZE + 1)}–{num(Math.min(page * PAGE_SIZE, data.total))} of {num(data.total)}
            </span>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="px-2 tabular">
                Page {page} of {totalPages}
              </span>
              <Button size="icon" variant="ghost" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages} aria-label="Next page">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {showClearModal && (
        <PasswordConfirmModal
          title="Delete all sales history?"
          warning={
            <>
              <p>Every order and bill will be permanently removed. Inventory is not affected.</p>
              <p className="text-gray-500 dark:text-gray-400">
                Bill numbering restarts from P-001 / V-001. A database backup is saved first.
              </p>
            </>
          }
          confirmLabel="Delete all sales"
          onClose={() => setShowClearModal(false)}
          onConfirm={handleClearAllConfirm}
        />
      )}
    </div>
  );
}
