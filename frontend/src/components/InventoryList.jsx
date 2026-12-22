import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  Download,
  IndianRupee,
  Package,
  PackageX,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import EditableCell from "./EditableCell";
import AddProductModal from "./AddProductModal";
import {
  Alert,
  Button,
  Card,
  CategoryBadge,
  EmptyState,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  PasswordConfirmModal,
  StatusPill,
  cx,
} from "./ui";
import { api, apiDownload } from "../lib/api";
import { EXPIRY_WARN_DAYS, LOW_STOCK_THRESHOLD, daysUntil, fmtExpiry, inr, inrCompact, num } from "../lib/format";

const DEFAULT_WIDTHS = {
  drug_code: 110,
  name: 280,
  mrp: 100,
  current_stock: 100,
  expiry_date: 190,
  units: 80,
  purchase_price: 120,
  margin: 90,
  category: 110,
  supplier: 160,
  barcode: 150,
  actions: 60,
};

const COLUMNS = [
  { field: "drug_code", label: "Drug code" },
  { field: "name", label: "Composition" },
  { field: "mrp", label: "MRP", align: "right" },
  { field: "current_stock", label: "Stock", align: "right" },
  { field: "expiry_date", label: "Expiry" },
  { field: "units", label: "Units", align: "right" },
  { field: "purchase_price", label: "Purchase", align: "right" },
  { field: "margin", label: "Margin", align: "right" },
  { field: "category", label: "Category" },
  { field: "supplier", label: "Supplier" },
  { field: "barcode", label: "Barcode" },
  { field: "actions", label: "", sortable: false },
];

const NUMERIC_FIELDS = ["mrp", "purchase_price", "current_stock", "units", "margin"];

const FILTERS = [
  { id: "all", label: "All" },
  { id: "PMBI", label: "PMBI" },
  { id: "Private", label: "Private" },
  { id: "low", label: "Low stock" },
  { id: "expiring", label: "Expiring / expired" },
];

function loadColWidths() {
  try {
    const saved = localStorage.getItem("inventoryColumnWidths.v2");
    if (saved) return { ...DEFAULT_WIDTHS, ...JSON.parse(saved) };
  } catch {}
  return { ...DEFAULT_WIDTHS };
}

const marginOf = (p) => (Number(p.mrp) > 0 ? ((p.mrp - p.purchase_price) / p.mrp) * 100 : null);
const isLow = (p) => Number(p.current_stock) <= LOW_STOCK_THRESHOLD;
const expiryDays = (p) => (p.expiry_date ? daysUntil(p.expiry_date) : null);
const isExpiring = (p) => {
  const d = expiryDays(p);
  return d !== null && d <= EXPIRY_WARN_DAYS && Number(p.current_stock) > 0;
};

function ExpiryDisplay({ value }) {
  const d = daysUntil(value);
  return (
    <span className="flex items-center gap-2 min-w-0 whitespace-nowrap">
      <span className="tabular">{fmtExpiry(value)}</span>
      {d !== null && d < 0 && <StatusPill tone="critical">Expired</StatusPill>}
      {d !== null && d >= 0 && d <= EXPIRY_WARN_DAYS && <StatusPill tone="warning">{d}d</StatusPill>}
    </span>
  );
}

function StockDisplay({ value }) {
  const n = Number(value);
  if (n <= 0)
    return (
      <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
        <PackageX className="w-3.5 h-3.5" /> {n}
      </span>
    );
  if (n <= LOW_STOCK_THRESHOLD)
    return (
      <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
        <AlertTriangle className="w-3.5 h-3.5" /> {n}
      </span>
    );
  return <span>{num(n)}</span>;
}

function StatTile({ icon: Icon, label, value, sub, tone, active, onClick }) {
  const iconTone = {
    neutral: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
    brand: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300",
    warning: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
    critical: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
  }[tone];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cx(
        "text-left flex items-center gap-3 px-4 py-3 rounded-xl border bg-white dark:bg-gray-900 transition-colors",
        active ? "border-brand-500 ring-2 ring-brand-500/15" : "border-gray-200 dark:border-gray-800",
        onClick && "hover:border-gray-300 dark:hover:border-gray-700"
      )}
    >
      <div className={cx("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", iconTone)}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
        <div className="text-lg font-semibold leading-tight tabular">{value}</div>
        {sub && <div className="text-[11px] text-gray-400 dark:text-gray-500">{sub}</div>}
      </div>
    </Tag>
  );
}

export default function InventoryList() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadIssues, setUploadIssues] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [sortField, setSortField] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  const [uploading, setUploading] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [colWidths, setColWidths] = useState(loadColWidths);
  const fileInputRef = useRef(null);

  const handleResizeStart = (e, field) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = colWidths[field] ?? DEFAULT_WIDTHS[field] ?? 120;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const onMouseMove = (moveE) => {
      const newWidth = Math.max(50, startWidth + moveE.clientX - startX);
      setColWidths((prev) => ({ ...prev, [field]: newWidth }));
    };
    const onMouseUp = () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      setColWidths((prev) => {
        localStorage.setItem("inventoryColumnWidths.v2", JSON.stringify(prev));
        return prev;
      });
    };
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const fetchProducts = useCallback(async () => {
    setError("");
    try {
      setProducts(await api("/inventory"));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateField = async (id, field, value) => {
    try {
      const updated = await api(`/inventory/${id}`, { method: "PUT", body: { [field]: value } });
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (err) {
      toast.error(err.message || "Could not save the change");
    }
  };

  const handleAddSuccess = ({ product, matched }) => {
    setShowAddModal(false);
    toast.success(
      matched ? `Stock added to "${product.name}" — now ${product.current_stock}` : `"${product.name}" added to inventory`
    );
    fetchProducts();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadIssues("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { added, updated, errors } = await api("/inventory/upload", { method: "POST", body: formData });
      toast.success(`Import complete: ${added} new, ${updated} restocked`);
      if (errors.length > 0) {
        const preview = errors.slice(0, 10).map((x) => `Row ${x.row}: ${x.message}`).join("\n");
        const more = errors.length > 10 ? `\n…and ${errors.length - 10} more` : "";
        setUploadIssues(`${errors.length} row${errors.length === 1 ? " was" : "s were"} skipped:\n${preview}${more}`);
      }
      fetchProducts();
    } catch (err) {
      setUploadIssues(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleExport = async () => {
    try {
      await apiDownload("/inventory/export", {
        method: "POST",
        body: { products: sortedProducts },
        filename: "inventory_export.xlsx",
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleClearAllConfirm = async (password) => {
    await api("/inventory/clear-all", { method: "POST", body: { password } });
    setProducts([]);
    setShowClearModal(false);
    toast.success("All inventory deleted. A backup was saved first.");
  };

  const confirmDelete = async () => {
    const { id, name } = pendingDelete;
    setPendingDelete(null);
    try {
      await api(`/inventory/${id}`, { method: "DELETE" });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.success(`Deleted "${name}"`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Header click cycles: ascending → descending → off
  const handleSort = (field) => {
    if (sortField !== field) {
      setSortField(field);
      setSortDirection("asc");
    } else if (sortDirection === "asc") {
      setSortDirection("desc");
    } else {
      setSortField(null);
    }
  };

  const stats = useMemo(() => {
    let value = 0;
    let low = 0;
    let expiring = 0;
    products.forEach((p) => {
      value += Math.max(0, Number(p.current_stock)) * Number(p.purchase_price || 0);
      if (isLow(p)) low += 1;
      if (isExpiring(p)) expiring += 1;
    });
    return { value, low, expiring };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "PMBI" || filter === "Private") {
        if (p.category !== filter) return false;
      } else if (filter === "low") {
        if (!isLow(p)) return false;
      } else if (filter === "expiring") {
        if (!isExpiring(p)) return false;
      }
      if (!q) return true;
      return (
        (p.name ?? "").toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        (p.drug_code ?? "").toLowerCase().includes(q) ||
        (p.supplier ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, search, filter]);

  // Natural sort ("2" before "10") for text; numeric compare for numbers.
  const sortedProducts = useMemo(() => {
    if (!sortField) return filteredProducts;
    const get = (p) => (sortField === "margin" ? marginOf(p) : p[sortField]);
    return [...filteredProducts].sort((a, b) => {
      const valA = get(a);
      const valB = get(b);
      const cmp = NUMERIC_FIELDS.includes(sortField)
        ? (Number(valA) || 0) - (Number(valB) || 0)
        : (valA ?? "").toString().localeCompare((valB ?? "").toString(), undefined, { numeric: true, sensitivity: "base" });
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [filteredProducts, sortField, sortDirection]);

  const tableWidth = Object.values(colWidths).reduce((a, b) => a + b, 0);
  const td = "px-1.5 py-0.5 border-b border-gray-100 dark:border-gray-800 overflow-hidden";

  return (
    <div className="h-full flex flex-col p-5 overflow-hidden">
      <PageHeader
        title="Inventory"
        description="Click any cell to edit. Changes save instantly."
        actions={
          <>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".xlsx" className="hidden" />
            <Button icon={Upload} onClick={() => fileInputRef.current?.click()} loading={uploading}>
              Import Excel
            </Button>
            <Button icon={Download} onClick={handleExport} disabled={products.length === 0}>
              Export
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setShowAddModal(true)}>
              Add product
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-4 shrink-0">
        <StatTile icon={Package} tone="brand" label="Products" value={num(products.length)} sub="SKUs in inventory" />
        <StatTile icon={IndianRupee} tone="neutral" label="Stock value" value={inrCompact(stats.value)} sub="at purchase price" />
        <StatTile
          icon={AlertTriangle}
          tone="critical"
          label="Low or out of stock"
          value={num(stats.low)}
          sub={`${LOW_STOCK_THRESHOLD} units or fewer`}
          active={filter === "low"}
          onClick={() => setFilter(filter === "low" ? "all" : "low")}
        />
        <StatTile
          icon={CalendarClock}
          tone="warning"
          label="Expiring or expired"
          value={num(stats.expiring)}
          sub={`within ${EXPIRY_WARN_DAYS} days, in stock`}
          active={filter === "expiring"}
          onClick={() => setFilter(filter === "expiring" ? "all" : "expiring")}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-3 shrink-0">
        <div className="w-full sm:w-80">
          <Input
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, drug code, barcode, supplier…"
          />
        </div>
        <div className="flex flex-wrap gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800/70">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cx(
                "px-3 h-8 rounded-md text-sm font-medium transition-colors",
                filter === f.id
                  ? "bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 shadow-sm"
                  : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">
          {sortedProducts.length === products.length
            ? `${num(products.length)} products`
            : `${num(sortedProducts.length)} of ${num(products.length)}`}
        </span>
        <Button variant="ghost" size="sm" icon={Trash2} className="ml-auto text-gray-500 hover:text-red-600" onClick={() => setShowClearModal(true)} disabled={products.length === 0}>
          Clear all
        </Button>
      </div>

      {error && <Alert className="mb-3">{error}</Alert>}
      {uploadIssues && (
        <Alert tone="warning" className="mb-3" onDismiss={() => setUploadIssues("")}>
          {uploadIssues}
        </Alert>
      )}

      <Card className="flex-1 min-h-0 overflow-auto">
        {loading ? (
          <LoadingBlock label="Loading inventory…" />
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add products one by one, or import your stock list from Excel."
            action={
              <div className="flex gap-2">
                <Button icon={Upload} onClick={() => fileInputRef.current?.click()}>Import Excel</Button>
                <Button variant="primary" icon={Plus} onClick={() => setShowAddModal(true)}>Add product</Button>
              </div>
            }
          />
        ) : (
          <>
            <table className="text-sm border-separate border-spacing-0" style={{ tableLayout: "fixed", width: tableWidth }}>
              <thead>
                <tr>
                  {COLUMNS.map(({ field, label, align, sortable = true }) => {
                    const active = sortField === field;
                    const SortIcon = !active ? ArrowUpDown : sortDirection === "asc" ? ArrowUp : ArrowDown;
                    return (
                      <th
                        key={field}
                        style={{ width: colWidths[field] }}
                        className="relative sticky top-0 z-10 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-500 dark:text-gray-400 text-left"
                      >
                        {sortable ? (
                          <button
                            onClick={() => handleSort(field)}
                            className={cx(
                              "group w-full flex items-center gap-1 px-3.5 py-2.5 hover:text-gray-900 dark:hover:text-gray-100",
                              align === "right" && "justify-end",
                              active && "text-gray-900 dark:text-gray-100"
                            )}
                          >
                            <span className="truncate">{label}</span>
                            <SortIcon className={cx("w-3.5 h-3.5 shrink-0", active ? "text-brand-600" : "opacity-0 group-hover:opacity-60")} />
                          </button>
                        ) : (
                          <span className="block px-3.5 py-2.5">{label}</span>
                        )}
                        <div
                          onMouseDown={(e) => handleResizeStart(e, field)}
                          className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize hover:bg-brand-500/30 select-none"
                        />
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sortedProducts.map((product) => {
                  const margin = marginOf(product);
                  return (
                    <tr key={product.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/30">
                      <td className={td}>
                        <EditableCell value={product.drug_code} onSave={(v) => updateField(product.id, "drug_code", v)} />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.name}
                          onSave={(v) => updateField(product.id, "name", v)}
                          placeholder="Enter composition"
                          displayClassName="font-medium"
                        />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.mrp}
                          type="number"
                          step="0.01"
                          align="right"
                          onSave={(v) => updateField(product.id, "mrp", parseFloat(v) || 0)}
                          formatDisplay={(v) => inr(v)}
                        />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.current_stock}
                          type="number"
                          step="1"
                          align="right"
                          onSave={(v) => updateField(product.id, "current_stock", parseInt(v, 10) || 0)}
                          formatDisplay={(v) => <StockDisplay value={v} />}
                        />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.expiry_date}
                          type="date"
                          onSave={(v) => updateField(product.id, "expiry_date", v || null)}
                          formatDisplay={(v) => <ExpiryDisplay value={v} />}
                          placeholder="Not set"
                        />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.units}
                          type="number"
                          step="1"
                          align="right"
                          onSave={(v) => updateField(product.id, "units", v === "" ? null : parseInt(v, 10) || 0)}
                        />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.purchase_price}
                          type="number"
                          step="0.01"
                          align="right"
                          onSave={(v) => updateField(product.id, "purchase_price", parseFloat(v) || 0)}
                          formatDisplay={(v) => inr(v)}
                        />
                      </td>
                      <td className={cx(td, "px-3.5 text-right tabular text-gray-600 dark:text-gray-400")}>
                        {margin === null ? "—" : `${margin.toFixed(1)}%`}
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.category}
                          type="select"
                          options={["PMBI", "Private"]}
                          onSave={(v) => updateField(product.id, "category", v)}
                          formatDisplay={(v) => <CategoryBadge category={v} />}
                        />
                      </td>
                      <td className={td}>
                        <EditableCell value={product.supplier} onSave={(v) => updateField(product.id, "supplier", v)} placeholder="Enter supplier" />
                      </td>
                      <td className={td}>
                        <EditableCell
                          value={product.barcode}
                          onSave={(v) => updateField(product.id, "barcode", v)}
                          formatDisplay={(v) => <span className="block truncate tabular text-gray-600 dark:text-gray-400">{v}</span>}
                        />
                      </td>
                      <td className={cx(td, "text-center")}>
                        <button
                          onClick={() => setPendingDelete({ id: product.id, name: product.name || "this product" })}
                          className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                          title="Delete product"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {sortedProducts.length === 0 && (
              <EmptyState icon={Search} title="No matching products" description="Try a different search or filter." />
            )}
          </>
        )}
      </Card>

      {showAddModal && <AddProductModal onClose={() => setShowAddModal(false)} onSuccess={handleAddSuccess} />}

      {pendingDelete && (
        <Modal
          title="Delete product?"
          description={`"${pendingDelete.name}" will be removed from inventory. Past bills are not affected.`}
          size="sm"
          onClose={() => setPendingDelete(null)}
          footer={
            <>
              <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
              <Button variant="danger" onClick={confirmDelete} autoFocus>
                Delete
              </Button>
            </>
          }
        />
      )}

      {showClearModal && (
        <PasswordConfirmModal
          title="Delete all inventory?"
          warning={
            <>
              <p>
                Every product ({num(products.length)}) will be permanently removed. Sales history is kept.
              </p>
              <p className="text-gray-500 dark:text-gray-400">A backup of the database is saved before anything is deleted.</p>
            </>
          }
          confirmLabel="Delete all inventory"
          onClose={() => setShowClearModal(false)}
          onConfirm={handleClearAllConfirm}
        />
      )}
    </div>
  );
}
