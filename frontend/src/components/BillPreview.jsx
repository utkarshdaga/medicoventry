import { useEffect, useState } from "react";
import { ArrowLeft, CircleCheck, Printer, Plus } from "lucide-react";
import { Button, Card } from "./ui";
import { api } from "../lib/api";
import { fmtDate, fmtTime, inr } from "../lib/format";

// One printable bill (PMBI or Private). Class names prefixed "bill-" drive the
// 80mm thermal print layout in index.css — keep them when restyling.
function BillCard({ title, billNumber, date, time, customerName, items, footerRows, isPmbi, storeSettings }) {
  return (
    <div className="bill-card flex-1 min-w-[300px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 shadow-sm">
      <div className="text-center mb-4 pb-4 border-b border-dashed border-gray-300 dark:border-gray-700">
        <div className="text-xl font-bold tracking-wide text-gray-900 dark:text-gray-100">{storeSettings?.storeName || ""}</div>
        {storeSettings?.storeAddress && (
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{storeSettings.storeAddress}</div>
        )}
        {isPmbi && storeSettings?.pmbjpRegNumber && (
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">PMBJP Reg. No.: {storeSettings.pmbjpRegNumber}</div>
        )}
        <div className="mt-2 inline-block text-[11px] font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
          {title}
        </div>
      </div>

      <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mb-1">
        <span>
          Bill No.: <strong className="text-gray-900 dark:text-gray-100">{billNumber}</strong>
        </span>
        <span>
          {date}
          {time ? `, ${time}` : ""}
        </span>
      </div>
      {customerName && (
        <div className="text-xs text-gray-600 dark:text-gray-400 mb-3">
          Customer: <strong className="text-gray-900 dark:text-gray-100">{customerName}</strong>
        </div>
      )}

      <table className="w-full text-sm mt-3 mb-4">
        <thead>
          <tr className="text-xs text-gray-500 dark:text-gray-400 border-y border-gray-200 dark:border-gray-700">
            <th className="py-1.5 pr-2 text-left font-medium">Medicine</th>
            <th className="py-1.5 px-2 text-right font-medium w-10">Qty</th>
            <th className="py-1.5 px-2 text-right font-medium w-20">Price</th>
            <th className="py-1.5 pl-2 text-right font-medium w-20">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const isOverridden = item.overridden_price != null;
            const effectivePrice = isOverridden ? item.overridden_price : item.mrp;
            return (
              <tr key={idx} className="border-b border-gray-100 dark:border-gray-800 last:border-0">
                <td className="py-1.5 pr-2 text-gray-900 dark:text-gray-100">
                  {item.product_name}
                  {isOverridden && <span className="ml-1 text-xs text-gray-400 line-through">{inr(item.mrp)}</span>}
                </td>
                <td className="py-1.5 px-2 text-right tabular">{item.quantity}</td>
                <td className="py-1.5 px-2 text-right tabular">{inr(effectivePrice)}</td>
                <td className="py-1.5 pl-2 text-right font-medium tabular">{inr(effectivePrice * item.quantity)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="space-y-1">
        {footerRows.map(({ label, value, bold, large }) => (
          <div
            key={label}
            className={`flex justify-between ${large ? "pt-2 border-t border-gray-200 dark:border-gray-700" : ""}`}
          >
            <span className={`${bold ? "font-bold" : "font-medium"} ${large ? "text-sm" : "text-xs"} text-gray-600 dark:text-gray-400`}>
              {label}
            </span>
            <span className={`tabular ${bold ? "font-bold text-gray-900 dark:text-gray-100" : "text-gray-700 dark:text-gray-300"} ${large ? "text-base" : "text-xs"}`}>
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const signed = (v) => `${v > 0 ? "+" : "−"}${inr(Math.abs(v))}`;

export default function BillPreview({ result, onNewSale, newSaleLabel = "New sale", isReprint = false }) {
  // BillPreview fetches its own settings — don't pass them down as props.
  const [storeSettings, setStoreSettings] = useState(null);

  useEffect(() => {
    api("/settings").then(setStoreSettings).catch(() => {});
  }, []);

  const {
    pmbiBillNumber,
    privateBillNumber,
    pmbiItems,
    privateItems,
    pmbiSubtotal,
    privateSubtotal,
    discountAmount,
    grandTotal,
    customerName,
    discountType,
    discountValue,
    saleOrderNumber,
    createdAt,
  } = result;

  const when = createdAt || new Date().toISOString();
  const date = fmtDate(when);
  const time = fmtTime(when);

  const exactTotal = Number(pmbiSubtotal) + Number(privateSubtotal) - Number(discountAmount);
  const roundOff = +(Number(grandTotal) - exactTotal).toFixed(2);
  const hasBothBills = !!(pmbiBillNumber && privateBillNumber);
  const discountLabel = discountType === "percent" ? `Discount (${discountValue}%)` : "Discount";

  const pmbiFooter = [{ label: "Subtotal", value: inr(pmbiSubtotal), bold: hasBothBills, large: true }];
  const privateFooter = [{ label: "Subtotal", value: inr(privateSubtotal), bold: hasBothBills, large: true }];

  // Single bill: discount / round-off / grand total sit in the bill footer.
  // Dual bill: each card shows only its subtotal; the maths goes in bill-print-summary.
  if (!hasBothBills) {
    const singleFooter = pmbiBillNumber ? pmbiFooter : privateFooter;
    if (discountAmount > 0) singleFooter.push({ label: discountLabel, value: `−${inr(discountAmount)}` });
    if (roundOff !== 0) singleFooter.push({ label: "Round off", value: signed(roundOff) });
    singleFooter.push({ label: "Grand Total", value: inr(Math.round(grandTotal), 0), bold: true, large: true });
  }

  return (
    <div className="bill-preview-root h-full overflow-y-auto p-5">
      {/* Screen header — hidden on print */}
      <div className="no-print max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            {!isReprint && (
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center">
                <CircleCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{isReprint ? "Reprint bills" : "Sale complete"}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Order <span className="font-medium text-gray-700 dark:text-gray-300">{saleOrderNumber}</span> · {date}, {time}
                {customerName ? ` · ${customerName}` : ""}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="lg" icon={Printer} onClick={() => window.print()}>
              Print
            </Button>
            <Button size="lg" variant="primary" icon={isReprint ? ArrowLeft : Plus} onClick={onNewSale} autoFocus>
              {newSaleLabel}
            </Button>
          </div>
        </div>

        <Card className="mb-5 px-5 py-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          {pmbiBillNumber && <Metric label={`PMBI · ${pmbiBillNumber}`} value={inr(pmbiSubtotal)} dot="#257de0" />}
          {privateBillNumber && <Metric label={`Private · ${privateBillNumber}`} value={inr(privateSubtotal)} dot="#f47230" />}
          {discountAmount > 0 && <Metric label={discountLabel} value={`−${inr(discountAmount)}`} />}
          {roundOff !== 0 && <Metric label="Round off" value={signed(roundOff)} muted />}
          <div className="ml-auto text-right">
            <div className="text-xs text-gray-500 dark:text-gray-400">Grand total</div>
            <div className="text-2xl font-semibold tracking-tight tabular">{inr(Math.round(grandTotal), 0)}</div>
          </div>
        </Card>
      </div>

      {/* Bills — visible on screen and print */}
      <div className="bill-print-area max-w-5xl mx-auto">
        <div className="bill-row flex flex-col md:flex-row gap-5">
          {pmbiBillNumber && pmbiItems.length > 0 && (
            <BillCard
              title="PMBI Bill"
              billNumber={pmbiBillNumber}
              date={date}
              time={time}
              customerName={customerName}
              items={pmbiItems}
              footerRows={pmbiFooter}
              isPmbi
              storeSettings={storeSettings}
            />
          )}
          {hasBothBills && <div className="bill-separator hidden" />}
          {privateBillNumber && privateItems.length > 0 && (
            <BillCard
              title="Private Bill"
              billNumber={privateBillNumber}
              date={date}
              time={time}
              customerName={customerName}
              items={privateItems}
              footerRows={privateFooter}
              isPmbi={false}
              storeSettings={storeSettings}
            />
          )}
        </div>
        {hasBothBills && (
          <div className="bill-print-summary hidden">
            <div className="flex justify-between py-0.5">
              <span>PMBI Subtotal</span>
              <span>{inr(pmbiSubtotal)}</span>
            </div>
            <div className="flex justify-between py-0.5">
              <span>Private Subtotal</span>
              <span>{inr(privateSubtotal)}</span>
            </div>
            {Number(discountAmount) > 0 && (
              <div className="flex justify-between py-0.5">
                <span>{discountLabel}</span>
                <span>−{inr(discountAmount)}</span>
              </div>
            )}
            {roundOff !== 0 && (
              <div className="flex justify-between py-0.5">
                <span>Round off</span>
                <span>{signed(roundOff)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold">
              <span>GRAND TOTAL</span>
              <span>{inr(Math.round(grandTotal), 0)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, dot, muted }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        {dot && <span className="w-2 h-2 rounded-full" style={{ background: dot }} />}
        {label}
      </div>
      <div className={`text-base tabular ${muted ? "text-gray-500 dark:text-gray-400" : "font-semibold"}`}>{value}</div>
    </div>
  );
}
