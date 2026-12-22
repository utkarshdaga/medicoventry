import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import BillPreview from "./BillPreview";
import { Alert, Button, Card, CategoryBadge, LoadingBlock } from "./ui";
import { api } from "../lib/api";
import { fmtDateTime, inr } from "../lib/format";

const signed = (v) => `${v > 0 ? "+" : "−"}${inr(Math.abs(v))}`;

export default function SaleDetail({ saleId, onBack }) {
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isReprinting, setIsReprinting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError("");
    setSale(null);
    api(`/sales/${saleId}`)
      .then(setSale)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [saleId]);

  if (loading) return <LoadingBlock label="Loading order…" />;

  if (error || !sale) {
    return (
      <div className="p-5 max-w-lg space-y-3">
        <Alert>{error || "Order not found"}</Alert>
        <Button icon={ArrowLeft} onClick={onBack}>
          Back to sales history
        </Button>
      </div>
    );
  }

  const pmbiItems = sale.items.filter((i) => i.category === "PMBI");
  const privateItems = sale.items.filter((i) => i.category === "Private");

  if (isReprinting) {
    return (
      <BillPreview
        isReprint
        result={{
          pmbiBillNumber: sale.pmbi_bill_number,
          privateBillNumber: sale.private_bill_number,
          pmbiItems,
          privateItems,
          pmbiSubtotal: sale.pmbi_subtotal,
          privateSubtotal: sale.private_subtotal,
          discountAmount: sale.discount_amount,
          grandTotal: sale.grand_total,
          customerName: sale.customer_name,
          discountType: sale.discount_type,
          discountValue: sale.discount_value,
          saleOrderNumber: sale.sale_order_number,
          createdAt: sale.created_at,
        }}
        onNewSale={() => setIsReprinting(false)}
        newSaleLabel="Back to order"
      />
    );
  }

  // Round-off is derived, not stored: grand_total is already rounded.
  const exactTotal = Number(sale.pmbi_subtotal) + Number(sale.private_subtotal) - Number(sale.discount_amount);
  const roundOff = +(Number(sale.grand_total) - exactTotal).toFixed(2);
  const units = sale.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="h-full flex flex-col p-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 shrink-0">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="secondary" onClick={onBack} aria-label="Back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight tabular">Order {sale.sale_order_number}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {fmtDateTime(sale.created_at)}
              {sale.customer_name ? ` · ${sale.customer_name}` : ""}
            </p>
          </div>
        </div>
        <Button variant="primary" icon={Printer} onClick={() => setIsReprinting(true)}>
          Reprint bills
        </Button>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4">
        <Card className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-sm border-separate border-spacing-0">
            <thead>
              <tr className="text-xs font-medium text-gray-500 dark:text-gray-400 [&>th]:sticky [&>th]:top-0 [&>th]:bg-gray-50 dark:[&>th]:bg-gray-800 [&>th]:border-b [&>th]:border-gray-200 dark:[&>th]:border-gray-700 [&>th]:px-4 [&>th]:py-2.5">
                <th className="text-left">Medicine</th>
                <th className="text-left">Category</th>
                <th className="text-right">MRP</th>
                <th className="text-right">Sold at</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item) => (
                <tr key={item.id} className="[&>td]:border-b [&>td]:border-gray-100 dark:[&>td]:border-gray-800 [&>td]:px-4 [&>td]:py-2.5">
                  <td className="font-medium">{item.product_name}</td>
                  <td>
                    <CategoryBadge category={item.category} />
                  </td>
                  <td className="text-right tabular text-gray-500 dark:text-gray-400">{inr(item.mrp)}</td>
                  <td className="text-right tabular">
                    {item.overridden_price != null ? (
                      <span className="text-amber-700 dark:text-amber-400 font-medium">{inr(item.overridden_price)}</span>
                    ) : (
                      <span className="text-gray-500 dark:text-gray-400">MRP</span>
                    )}
                  </td>
                  <td className="text-right tabular">{item.quantity}</td>
                  <td className="text-right font-semibold tabular">{inr(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="lg:w-80 shrink-0 h-fit">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 space-y-2">
            {sale.pmbi_bill_number && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">PMBI bill</span>
                <span className="font-semibold text-blue-700 dark:text-blue-300 tabular">{sale.pmbi_bill_number}</span>
              </div>
            )}
            {sale.private_bill_number && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Private bill</span>
                <span className="font-semibold text-orange-700 dark:text-orange-300 tabular">{sale.private_bill_number}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500 dark:text-gray-400">Items</span>
              <span className="tabular">
                {sale.items.length} ({units} units)
              </span>
            </div>
          </div>
          <div className="px-5 py-4 space-y-2 text-sm">
            {pmbiItems.length > 0 && <Row label="PMBI subtotal" value={inr(sale.pmbi_subtotal)} />}
            {privateItems.length > 0 && <Row label="Private subtotal" value={inr(sale.private_subtotal)} />}
            {sale.discount_amount > 0 && (
              <Row
                label={`Discount${sale.discount_type === "percent" ? ` (${sale.discount_value}%)` : ""}`}
                value={`−${inr(sale.discount_amount)}`}
              />
            )}
            {roundOff !== 0 && <Row label="Round off" value={signed(roundOff)} muted />}
            <div className="flex items-end justify-between pt-3 mt-1 border-t border-gray-100 dark:border-gray-800">
              <span className="text-gray-600 dark:text-gray-300">Grand total</span>
              <span className="text-2xl font-semibold tracking-tight tabular">{inr(sale.grand_total, 0)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, muted }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500 dark:text-gray-400">{label}</span>
      <span className={muted ? "text-gray-500 dark:text-gray-400 tabular" : "font-medium tabular"}>{value}</span>
    </div>
  );
}
