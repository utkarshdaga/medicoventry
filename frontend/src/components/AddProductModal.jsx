import { useState } from "react";
import { Info } from "lucide-react";
import { Alert, Button, Field, Input, Select, Sheet } from "./ui";
import { api } from "../lib/api";

const EMPTY_FORM = {
  name: "",
  category: "PMBI",
  supplier: "",
  drug_code: "",
  barcode: "",
  mrp: "",
  purchase_price: "",
  current_stock: "",
  units: "",
  expiry_date: "",
};

// Side panel for adding a product. If Barcode (or Drug Code) + MRP match an
// existing product, the stock is added to it instead of creating a duplicate.
export default function AddProductModal({ onClose, onSuccess }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError("");

    if (!form.name.trim()) return setError("Composition is required.");
    if (!form.supplier.trim()) return setError("Supplier is required.");
    if (form.mrp === "") return setError("MRP is required.");
    if (form.purchase_price === "") return setError("Purchase price is required.");
    if (form.current_stock === "") return setError("Stock quantity is required.");

    setSaving(true);
    try {
      const data = await api("/inventory", {
        method: "POST",
        body: {
          name: form.name.trim(),
          category: form.category,
          supplier: form.supplier.trim(),
          drug_code: form.drug_code.trim(),
          barcode: form.barcode.trim(),
          mrp: parseFloat(form.mrp),
          purchase_price: parseFloat(form.purchase_price),
          current_stock: parseInt(form.current_stock, 10),
          units: form.units === "" ? null : parseInt(form.units, 10),
          expiry_date: form.expiry_date || null,
        },
      });
      onSuccess(data);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const mrp = parseFloat(form.mrp);
  const pp = parseFloat(form.purchase_price);
  const margin = mrp > 0 && pp >= 0 ? ((mrp - pp) / mrp) * 100 : null;

  return (
    <Sheet
      title="Add product"
      description="New stock for an existing product is added to it automatically."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={handleSubmit}>
            Save product
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <Field label="Composition / medicine name" required>
          <Input value={form.name} onChange={set("name")} autoFocus placeholder="e.g. Paracetamol 500mg Tablet" />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Category" required>
            <Select value={form.category} onChange={set("category")}>
              <option value="PMBI">PMBI (Jan Aushadhi)</option>
              <option value="Private">Private</option>
            </Select>
          </Field>
          <Field label="Supplier" required>
            <Input value={form.supplier} onChange={set("supplier")} />
          </Field>
          <Field label="Drug code">
            <Input value={form.drug_code} onChange={set("drug_code")} />
          </Field>
          <Field label="Barcode">
            <Input value={form.barcode} onChange={set("barcode")} />
          </Field>
        </div>

        <div className="pt-1 border-t border-gray-100 dark:border-gray-800" />

        <div className="grid grid-cols-2 gap-4">
          <Field label="MRP (₹)" required>
            <Input type="number" step="0.01" min="0" value={form.mrp} onChange={set("mrp")} className="tabular" />
          </Field>
          <Field
            label="Purchase price (₹)"
            required
            hint={margin !== null && isFinite(margin) ? `Margin: ${margin.toFixed(1)}%` : null}
          >
            <Input type="number" step="0.01" min="0" value={form.purchase_price} onChange={set("purchase_price")} className="tabular" />
          </Field>
          <Field label="Stock quantity" required>
            <Input type="number" step="1" value={form.current_stock} onChange={set("current_stock")} className="tabular" />
          </Field>
          <Field label="Units per pack">
            <Input type="number" step="1" min="0" value={form.units} onChange={set("units")} className="tabular" />
          </Field>
          <Field label="Expiry date" className="col-span-2 sm:col-span-1">
            <Input type="date" value={form.expiry_date} onChange={set("expiry_date")} />
          </Field>
        </div>

        <div className="flex gap-2.5 rounded-lg bg-gray-50 dark:bg-gray-800/50 px-3.5 py-3 text-xs text-gray-600 dark:text-gray-400">
          <Info className="w-4 h-4 shrink-0 text-gray-400" />
          <p>
            If the barcode (or drug code) <strong>and</strong> MRP match an existing product, this quantity is added to its
            stock. A different MRP creates a separate product, so old and new price batches stay apart.
          </p>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Sheet>
  );
}
