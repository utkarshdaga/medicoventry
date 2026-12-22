import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Minus, Plus, ScanBarcode, ShoppingCart, Trash2, User, X } from "lucide-react";
import DisambiguationModal from "./DisambiguationModal";
import BillPreview from "./BillPreview";
import { Alert, Button, Card, CategoryBadge, EmptyState, Kbd, Modal, StatusPill, cx, inputClass } from "./ui";
import { api } from "../lib/api";
import { inr } from "../lib/format";

let _cartIdCounter = 0;
const newCartId = () => ++_cartIdCounter;

export default function BillingCounter({ onSaleComplete, storeSettings, onGoToSettings }) {
  const [scanInput, setScanInput] = useState("");
  const [cart, setCart] = useState([]);
  const [disambigProducts, setDisambigProducts] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [discountType, setDiscountType] = useState("amount");
  const [discountValue, setDiscountValue] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [billResult, setBillResult] = useState(null);

  const scanInputRef = useRef(null);
  const notFoundTimerRef = useRef(null);
  const debounceRef = useRef(null);
  const dropdownContainerRef = useRef(null);
  const [dropdownResults, setDropdownResults] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const focusScan = useCallback(() => {
    setTimeout(() => scanInputRef.current?.focus(), 30);
  }, []);

  useEffect(() => {
    focusScan();
    return () => {
      if (notFoundTimerRef.current) clearTimeout(notFoundTimerRef.current);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [focusScan]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownContainerRef.current && !dropdownContainerRef.current.contains(e.target)) {
        setDropdownVisible(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const addToCart = useCallback(
    (product) => {
      setCart((prev) => {
        const existing = prev.find((item) => item.product_id === product.id && item.mrp === product.mrp);
        if (existing) {
          return prev.map((item) =>
            item.cartId === existing.cartId
              ? { ...item, quantity: (parseInt(item.quantity, 10) || 0) + 1 }
              : item
          );
        }
        return [
          ...prev,
          {
            cartId: newCartId(),
            product_id: product.id,
            product_name: product.name,
            category: product.category,
            mrp: product.mrp,
            stock: Number(product.current_stock),
            quantity: 1,
            overridden_price: "",
          },
        ];
      });
      setScanInput("");
      setDropdownVisible(false);
      setDropdownResults([]);
      focusScan();
    },
    [focusScan]
  );

  const handleSearch = useCallback(
    async (term) => {
      const q = term.trim();
      if (!q) return;
      try {
        const data = await api(`/sales/search?q=${encodeURIComponent(q)}`);
        if (data.length === 1) {
          addToCart(data[0]);
        } else if (data.length > 1) {
          setDisambigProducts(data);
          setScanInput("");
        } else {
          if (notFoundTimerRef.current) clearTimeout(notFoundTimerRef.current);
          setNotFound(true);
          setScanInput("");
          notFoundTimerRef.current = setTimeout(() => {
            setNotFound(false);
            focusScan();
          }, 2500);
        }
      } catch {
        setScanInput("");
        focusScan();
      }
    },
    [addToCart, focusScan]
  );

  const handleScanChange = (e) => {
    const val = e.target.value;
    setScanInput(val);
    setHighlightedIdx(-1);
    setNotFound(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) {
      setDropdownResults([]);
      setDropdownVisible(false);
      return;
    }
    setDropdownVisible(true);
    setDropdownLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        setDropdownResults(await api(`/sales/search?q=${encodeURIComponent(val.trim())}`));
      } catch {
        setDropdownResults([]);
      } finally {
        setDropdownLoading(false);
      }
    }, 200);
  };

  const addFromDropdown = useCallback(
    (product) => {
      setDropdownVisible(false);
      setDropdownResults([]);
      setHighlightedIdx(-1);
      addToCart(product);
    },
    [addToCart]
  );

  const handleScanKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.min(prev + 1, dropdownResults.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, -1));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIdx >= 0 && dropdownResults[highlightedIdx]) {
        addFromDropdown(dropdownResults[highlightedIdx]);
        return;
      }
      if (dropdownVisible && !dropdownLoading && dropdownResults.length > 0) {
        setDropdownVisible(false);
        if (dropdownResults.length === 1) {
          const product = dropdownResults[0];
          setDropdownResults([]);
          addToCart(product);
        } else {
          setDisambigProducts(dropdownResults);
          setDropdownResults([]);
          setScanInput("");
        }
        return;
      }
      // Fallback: direct search (USB scanners type + Enter before the debounce fires)
      setDropdownVisible(false);
      setDropdownResults([]);
      handleSearch(scanInput);
      return;
    }
    if (e.key === "Escape") {
      setDropdownVisible(false);
      setDropdownResults([]);
      setScanInput("");
    }
  };

  const handleDisambigSelect = (product) => {
    setDisambigProducts(null);
    addToCart(product);
  };

  const handleDisambigClose = () => {
    setDisambigProducts(null);
    focusScan();
  };

  const updateItem = (cartId, patch) =>
    setCart((prev) => prev.map((item) => (item.cartId === cartId ? { ...item, ...patch } : item)));

  // Quantity keeps the raw string while typing; validated on blur.
  const commitQuantity = (cartId, value) => {
    const qty = parseInt(value, 10);
    updateItem(cartId, { quantity: isNaN(qty) || qty < 1 ? 1 : qty });
  };

  const stepQuantity = (cartId, delta) =>
    setCart((prev) =>
      prev.map((item) =>
        item.cartId === cartId ? { ...item, quantity: Math.max(1, (parseInt(item.quantity, 10) || 1) + delta) } : item
      )
    );

  const removeItem = (cartId) => {
    setCart((prev) => prev.filter((item) => item.cartId !== cartId));
    focusScan();
  };

  const hasOverride = (item) => item.overridden_price !== "" && !isNaN(parseFloat(item.overridden_price));
  const getEffectivePrice = (item) => (hasOverride(item) ? parseFloat(item.overridden_price) : item.mrp);
  const getLineTotal = (item) => getEffectivePrice(item) * (parseInt(item.quantity, 10) || 0);

  const pmbiCart = cart.filter((i) => i.category === "PMBI");
  const privateCart = cart.filter((i) => i.category === "Private");
  const pmbiSubtotal = pmbiCart.reduce((sum, i) => sum + getLineTotal(i), 0);
  const privateSubtotal = privateCart.reduce((sum, i) => sum + getLineTotal(i), 0);
  const totalBeforeDiscount = pmbiSubtotal + privateSubtotal;

  // Same caps as the server: ₹ discount ≤ bill total, % discount ≤ 100.
  const parsedDiscount = Math.max(0, parseFloat(discountValue) || 0);
  const discountAmount =
    discountType === "percent"
      ? (totalBeforeDiscount * Math.min(100, parsedDiscount)) / 100
      : Math.min(totalBeforeDiscount, parsedDiscount);
  const discountCapped =
    parsedDiscount > 0 &&
    (discountType === "percent" ? parsedDiscount > 100 : parsedDiscount > totalBeforeDiscount && cart.length > 0);
  const grandTotal = Math.max(0, totalBeforeDiscount - discountAmount);
  const roundedTotal = Math.round(grandTotal);
  const roundOff = +(roundedTotal - grandTotal).toFixed(2);
  const totalUnits = cart.reduce((s, i) => s + (parseInt(i.quantity, 10) || 0), 0);

  const handleGenerateBills = async () => {
    if (cart.length === 0 || submitting) return;
    setSubmitError("");
    setSubmitting(true);

    const payload = {
      customer_name: customerName.trim() || null,
      discount_type: parsedDiscount > 0 ? discountType : null,
      discount_value: parsedDiscount,
      items: cart.map((item) => ({
        product_id: item.product_id,
        product_name: item.product_name,
        category: item.category,
        mrp: item.mrp,
        overridden_price: hasOverride(item) ? parseFloat(item.overridden_price) : null,
        quantity: parseInt(item.quantity, 10) || 1,
      })),
    };

    try {
      const data = await api("/sales", { method: "POST", body: payload });
      setCart([]);
      setCustomerName("");
      setDiscountValue("");
      setDiscountType("amount");
      onSaleComplete?.();
      setBillResult(data);
      toast.success(`Order ${data.saleOrderNumber} saved`);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Keyboard shortcuts: F2 → search, F9 → generate bills
  const generateRef = useRef(handleGenerateBills);
  useEffect(() => {
    generateRef.current = handleGenerateBills;
  });
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "F2") {
        e.preventDefault();
        scanInputRef.current?.focus();
      } else if (e.key === "F9") {
        e.preventDefault();
        generateRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (billResult) {
    return (
      <BillPreview
        result={billResult}
        onNewSale={() => {
          setBillResult(null);
          focusScan();
        }}
      />
    );
  }

  return (
    <div className="h-full flex flex-col p-5 gap-4 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Billing counter</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Scan or search medicines — PMBI and Private bills are split automatically.</p>
        </div>
        <div className="hidden md:flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1.5"><Kbd>F2</Kbd> Search</span>
          <span className="flex items-center gap-1.5"><Kbd>F9</Kbd> Generate bills</span>
        </div>
      </div>

      {storeSettings && !storeSettings.storeName && (
        <Alert tone="warning" className="shrink-0">
          Store name is not set, so bills will print without a header.{" "}
          <button onClick={onGoToSettings} className="font-semibold underline underline-offset-2">
            Open Settings
          </button>
        </Alert>
      )}

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4">
        {/* ── Left: search + cart ── */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
          <div ref={dropdownContainerRef} className="relative shrink-0">
            <ScanBarcode className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            <input
              ref={scanInputRef}
              type="text"
              value={scanInput}
              onChange={handleScanChange}
              onKeyDown={handleScanKeyDown}
              placeholder="Scan barcode, or type medicine name / drug code…"
              className={cx(inputClass, "h-12 pl-12 pr-4 text-base rounded-xl")}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />

            {dropdownVisible && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden animate-pop-in">
                {dropdownLoading && <div className="px-4 py-3 text-sm text-gray-500">Searching…</div>}
                {!dropdownLoading && dropdownResults.length === 0 && (
                  <div className="px-4 py-3 text-sm text-gray-500">No matching products</div>
                )}
                {!dropdownLoading && dropdownResults.length > 0 && (
                  <div className="max-h-80 overflow-auto py-1">
                    {dropdownResults.map((p, idx) => (
                      <button
                        key={p.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addFromDropdown(p);
                        }}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        className={cx(
                          "w-full text-left px-4 py-2.5 flex items-center gap-3",
                          idx === highlightedIdx ? "bg-brand-50 dark:bg-brand-500/10" : ""
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{p.name}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {[p.drug_code && `Code ${p.drug_code}`, p.supplier].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <CategoryBadge category={p.category} />
                        <span className="w-20 text-right text-sm font-medium tabular">{inr(p.mrp)}</span>
                        <span
                          className={cx(
                            "w-20 text-right text-xs tabular",
                            Number(p.current_stock) <= 0 ? "text-red-600 dark:text-red-400 font-semibold" : "text-gray-500 dark:text-gray-400"
                          )}
                        >
                          {p.current_stock} in stock
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-4 px-4 py-2 border-t border-gray-100 dark:border-gray-800 text-[11px] text-gray-500">
                  <span className="flex items-center gap-1"><Kbd>↑↓</Kbd> navigate</span>
                  <span className="flex items-center gap-1"><Kbd>Enter</Kbd> add</span>
                  <span className="flex items-center gap-1"><Kbd>Esc</Kbd> close</span>
                </div>
              </div>
            )}
          </div>

          {notFound && (
            <Alert className="shrink-0">Product not found. Try a different barcode, drug code or name.</Alert>
          )}
          {submitError && (
            <Alert className="shrink-0" onDismiss={() => setSubmitError("")}>
              {submitError}
            </Alert>
          )}

          <Card className="flex-1 min-h-0 overflow-auto">
            {cart.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="Cart is empty"
                description="Scan a barcode or start typing a medicine name above to add it to the bill."
                className="h-full"
              />
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-800/80 backdrop-blur">
                  <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800">
                    <th className="pl-4 pr-2 py-2.5 w-8">#</th>
                    <th className="px-2 py-2.5">Medicine</th>
                    <th className="px-2 py-2.5 text-right w-24">MRP</th>
                    <th className="px-2 py-2.5 text-center w-36">Qty</th>
                    <th className="px-2 py-2.5 text-right w-32">Sell price</th>
                    <th className="px-2 py-2.5 text-right w-28">Amount</th>
                    <th className="pl-2 pr-3 py-2.5 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {cart.map((item, idx) => {
                    const overridden = hasOverride(item);
                    const qty = parseInt(item.quantity, 10) || 0;
                    const overStock = Number.isFinite(item.stock) && qty > item.stock;
                    return (
                      <tr key={item.cartId} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30">
                        <td className="pl-4 pr-2 py-2.5 text-xs text-gray-400 tabular">{idx + 1}</td>
                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-medium truncate">{item.product_name}</span>
                            <CategoryBadge category={item.category} />
                          </div>
                          {overStock && (
                            <StatusPill tone="warning" className="mt-1">
                              Only {Math.max(0, item.stock)} in stock
                            </StatusPill>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-right text-gray-500 dark:text-gray-400 tabular">{inr(item.mrp)}</td>
                        <td className="px-2 py-2">
                          <div className="flex items-center justify-center">
                            <button
                              onClick={() => stepQuantity(item.cartId, -1)}
                              className="h-8 w-8 flex items-center justify-center rounded-l-lg border border-gray-300 dark:border-gray-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.cartId, { quantity: e.target.value })}
                              onBlur={(e) => commitQuantity(item.cartId, e.target.value)}
                              onFocus={(e) => e.target.select()}
                              className="h-8 w-12 text-center text-sm font-medium border-y border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:bg-brand-50 dark:focus:bg-brand-500/10 tabular"
                            />
                            <button
                              onClick={() => stepQuantity(item.cartId, 1)}
                              className="h-8 w-8 flex items-center justify-center rounded-r-lg border border-gray-300 dark:border-gray-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.overridden_price}
                            onChange={(e) => updateItem(item.cartId, { overridden_price: e.target.value })}
                            onFocus={(e) => e.target.select()}
                            placeholder={Number(item.mrp).toFixed(2)}
                            title="Leave blank to sell at MRP"
                            className={cx(
                              inputClass,
                              "h-8 text-right tabular",
                              overridden && "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/50"
                            )}
                          />
                        </td>
                        <td className={cx("px-2 py-2.5 text-right font-semibold tabular", overridden && "text-amber-700 dark:text-amber-400")}>
                          {inr(getLineTotal(item))}
                        </td>
                        <td className="pl-2 pr-3 py-2.5 text-center">
                          <button
                            onClick={() => removeItem(item.cartId)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                            aria-label="Remove item"
                            title="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        {/* ── Right: totals panel ── */}
        <Card className="lg:w-[22rem] shrink-0 flex flex-col">
          <div className="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Current bill</h2>
              <span className="text-xs text-gray-500 dark:text-gray-400 tabular">
                {cart.length} item{cart.length !== 1 ? "s" : ""} · {totalUnits} unit{totalUnits !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="relative mt-3">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name (optional)"
                className={cx(inputClass, "pl-9")}
              />
            </div>
          </div>

          <div className="px-5 py-4 space-y-2.5 text-sm flex-1">
            <SummaryRow
              label={<span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#257de0]" />PMBI subtotal</span>}
              hint={pmbiCart.length ? `${pmbiCart.length} item${pmbiCart.length !== 1 ? "s" : ""}` : null}
              value={inr(pmbiSubtotal)}
            />
            <SummaryRow
              label={<span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-[#f47230]" />Private subtotal</span>}
              hint={privateCart.length ? `${privateCart.length} item${privateCart.length !== 1 ? "s" : ""}` : null}
              value={inr(privateSubtotal)}
            />

            <div className="pt-2">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-gray-600 dark:text-gray-300">Discount</span>
                {discountAmount > 0 && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium tabular">−{inr(discountAmount)}</span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className={cx(inputClass, "text-right tabular")}
                />
                <div className="flex rounded-lg border border-gray-300 dark:border-gray-700 p-0.5 bg-gray-50 dark:bg-gray-800 shrink-0">
                  {[
                    ["amount", "₹"],
                    ["percent", "%"],
                  ].map(([type, label]) => (
                    <button
                      key={type}
                      onClick={() => setDiscountType(type)}
                      className={cx(
                        "w-9 h-7 rounded-md text-sm font-semibold transition-colors",
                        discountType === type
                          ? "bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 shadow-sm"
                          : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {discountCapped && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Capped at {discountType === "percent" ? "100%" : "the bill total"}
                </p>
              )}
            </div>

            {roundOff !== 0 && cart.length > 0 && (
              <SummaryRow label="Round off" value={`${roundOff > 0 ? "+" : "−"}${inr(Math.abs(roundOff))}`} muted />
            )}
          </div>

          <div className="px-5 pb-5 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
            <div className="flex items-end justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-300">Grand total</span>
              <span className="text-3xl font-semibold tracking-tight tabular">{inr(roundedTotal, 0)}</span>
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={handleGenerateBills}
              disabled={cart.length === 0}
              loading={submitting}
            >
              {submitting ? "Saving…" : "Generate bills"}
              {!submitting && <span className="ml-1 text-[11px] font-medium text-white/70">F9</span>}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              className="w-full text-gray-500 hover:text-red-600"
              onClick={() => setShowClearConfirm(true)}
              disabled={cart.length === 0}
            >
              Clear cart
            </Button>
          </div>
        </Card>
      </div>

      {disambigProducts && (
        <DisambiguationModal products={disambigProducts} onSelect={handleDisambigSelect} onClose={handleDisambigClose} />
      )}

      {showClearConfirm && (
        <Modal
          title="Clear the cart?"
          description={`All ${cart.length} item${cart.length !== 1 ? "s" : ""} will be removed from this bill.`}
          size="sm"
          onClose={() => setShowClearConfirm(false)}
          footer={
            <>
              <Button onClick={() => setShowClearConfirm(false)}>Cancel</Button>
              <Button
                variant="danger"
                autoFocus
                onClick={() => {
                  setCart([]);
                  setShowClearConfirm(false);
                  focusScan();
                }}
              >
                Clear cart
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}

function SummaryRow({ label, hint, value, muted }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cx("flex items-center whitespace-nowrap", muted ? "text-gray-500 dark:text-gray-400" : "text-gray-600 dark:text-gray-300")}>
        {label}
        {hint && <span className="ml-1.5 text-xs text-gray-400">({hint})</span>}
      </span>
      <span className={cx("tabular", muted ? "text-gray-500 dark:text-gray-400" : "font-medium")}>{value}</span>
    </div>
  );
}
