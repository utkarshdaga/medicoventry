import { useEffect, useRef, useState } from "react";
import { CategoryBadge, Kbd, Modal, cx } from "./ui";
import { fmtExpiry, inr } from "../lib/format";

// Shown when a barcode / search term matches more than one product.
// ↑/↓ to move, Enter to pick, Esc or click outside to cancel.
export default function DisambiguationModal({ products, onSelect, onClose }) {
  const [active, setActiveState] = useState(0);
  // A ref mirrors the highlighted row so a fast ↓ + Enter (e.g. from a scanner
  // or keyboard wedge) picks the right row even before React re-renders.
  const activeRef = useRef(0);
  const setActive = (i) => {
    activeRef.current = i;
    setActiveState(i);
  };

  // Latest props in refs so the key listener is attached exactly once.
  const latest = useRef({ products, onSelect });
  useEffect(() => {
    latest.current = { products, onSelect };
  });

  useEffect(() => {
    const onKey = (e) => {
      const { products, onSelect } = latest.current;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const i = Math.min(activeRef.current + 1, products.length - 1);
        activeRef.current = i;
        setActiveState(i);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const i = Math.max(activeRef.current - 1, 0);
        activeRef.current = i;
        setActiveState(i);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const p = products[activeRef.current];
        if (p) onSelect(p);
      }
    };
    // Attach on the next tick: the Enter that opened this picker is still
    // bubbling, and must not immediately select the first row.
    const id = setTimeout(() => window.addEventListener("keydown", onKey), 0);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <Modal
      title="Multiple products match"
      description="Pick the one the customer is buying."
      onClose={onClose}
      size="xl"
      footer={
        <div className="flex-1 flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Kbd>↑↓</Kbd> move</span>
          <span className="flex items-center gap-1"><Kbd>Enter</Kbd> add to cart</span>
          <span className="flex items-center gap-1"><Kbd>Esc</Kbd> cancel</span>
        </div>
      }
    >
      <div className="rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs text-gray-500 dark:text-gray-400">
            <tr className="text-left">
              <th className="px-3 py-2 font-medium">Medicine</th>
              <th className="px-3 py-2 font-medium">Supplier</th>
              <th className="px-3 py-2 font-medium">Category</th>
              <th className="px-3 py-2 font-medium text-right">MRP</th>
              <th className="px-3 py-2 font-medium text-right">Stock</th>
              <th className="px-3 py-2 font-medium">Expiry</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {products.map((p, idx) => (
              <tr
                key={p.id}
                onClick={() => onSelect(p)}
                onMouseEnter={() => setActive(idx)}
                className={cx("cursor-pointer", idx === active && "bg-brand-50 dark:bg-brand-500/10")}
              >
                <td className="px-3 py-2.5 font-medium">{p.name}</td>
                <td className="px-3 py-2.5 text-gray-600 dark:text-gray-400">{p.supplier}</td>
                <td className="px-3 py-2.5"><CategoryBadge category={p.category} /></td>
                <td className="px-3 py-2.5 text-right font-medium tabular">{inr(p.mrp)}</td>
                <td className={cx("px-3 py-2.5 text-right tabular", Number(p.current_stock) <= 0 && "text-red-600 dark:text-red-400 font-semibold")}>
                  {p.current_stock}
                </td>
                <td className="px-3 py-2.5 text-gray-600 dark:text-gray-400 tabular">{fmtExpiry(p.expiry_date) || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
