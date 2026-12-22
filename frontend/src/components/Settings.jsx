import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { KeyRound, Lock, Store } from "lucide-react";
import { Alert, Button, Card, Field, Input, LoadingBlock, PageHeader, PasswordInput } from "./ui";
import { api } from "../lib/api";

export default function Settings({ onSaved }) {
  const [form, setForm] = useState({ storeName: "", storeAddress: "", pmbjpRegNumber: "" });
  const [hasPassword, setHasPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Password gate — the password is checked by the server, never sent to the browser.
  const [unlocked, setUnlocked] = useState(false);
  const [unlockedWith, setUnlockedWith] = useState("");
  const [gateInput, setGateInput] = useState("");
  const [gateError, setGateError] = useState("");
  const [checking, setChecking] = useState(false);
  const gateRef = useRef(null);

  useEffect(() => {
    api("/settings")
      .then((data) => {
        setForm({ storeName: data.storeName, storeAddress: data.storeAddress, pmbjpRegNumber: data.pmbjpRegNumber });
        setHasPassword(data.hasPassword);
        if (!data.hasPassword) setUnlocked(true);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!loading && !unlocked) setTimeout(() => gateRef.current?.focus(), 50);
  }, [loading, unlocked]);

  const handleUnlock = async (e) => {
    e?.preventDefault();
    setChecking(true);
    try {
      await api("/settings/verify", { method: "POST", body: { password: gateInput } });
      setUnlockedWith(gateInput);
      setUnlocked(true);
    } catch {
      setGateError("Incorrect password.");
      setGateInput("");
      setTimeout(() => gateRef.current?.focus(), 50);
    } finally {
      setChecking(false);
    }
  };

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError("");
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!form.storeName.trim()) return setError("Store name is required.");
    if (!hasPassword && !newPassword) return setError("Set an admin password — it protects settings and delete-all actions.");
    if (newPassword && newPassword !== confirmPassword) return setError("The two new passwords don't match.");

    setSaving(true);
    setError("");
    try {
      const saved = await api("/settings", {
        method: "PUT",
        body: { ...form, currentPassword: unlockedWith, newPassword: newPassword || undefined },
      });
      if (newPassword) setUnlockedWith(newPassword);
      setHasPassword(saved.hasPassword);
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Settings saved");
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock />;

  if (!unlocked) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <Card className="w-full max-w-sm p-7">
          <div className="w-10 h-10 rounded-full bg-brand-50 dark:bg-brand-500/10 flex items-center justify-center mb-4">
            <Lock className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          </div>
          <h2 className="text-lg font-semibold">Settings are locked</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-5">Enter the admin password to continue.</p>
          <form onSubmit={handleUnlock} className="space-y-3">
            <PasswordInput
              ref={gateRef}
              value={gateInput}
              onChange={(e) => {
                setGateInput(e.target.value);
                setGateError("");
              }}
              placeholder="Admin password"
            />
            {gateError && <p className="text-sm text-red-600 dark:text-red-400">{gateError}</p>}
            <Button type="submit" variant="primary" className="w-full" loading={checking} disabled={!gateInput}>
              Unlock
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-5">
      <PageHeader title="Settings" description="Store details printed on bills, and the admin password." />

      <form onSubmit={handleSave} className="max-w-2xl space-y-5">
        <Card>
          <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-800">
            <Store className="w-4 h-4 text-gray-400" />
            <div>
              <h2 className="text-sm font-semibold">Store details</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Shown at the top of every printed bill.</p>
            </div>
          </div>
          <div className="px-5 py-5 space-y-4">
            <Field label="Store name" required>
              <Input value={form.storeName} onChange={(e) => handleChange("storeName", e.target.value)} placeholder="e.g. Medicoventry" />
            </Field>
            <Field label="Store address">
              <Input
                value={form.storeAddress}
                onChange={(e) => handleChange("storeAddress", e.target.value)}
                placeholder="e.g. Shop 4, Main Road, City — 400001"
              />
            </Field>
            <Field label="PMBJP registration number" hint="Printed on PMBI (Jan Aushadhi) bills only.">
              <Input
                value={form.pmbjpRegNumber}
                onChange={(e) => handleChange("pmbjpRegNumber", e.target.value)}
                placeholder="e.g. PMBJP/MH/12345"
              />
            </Field>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-800">
            <KeyRound className="w-4 h-4 text-gray-400" />
            <div>
              <h2 className="text-sm font-semibold">Admin password</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Required to open Settings and to delete all inventory or sales.
              </p>
            </div>
          </div>
          <div className="px-5 py-5 grid sm:grid-cols-2 gap-4">
            <Field label={hasPassword ? "New password" : "Password"} hint={hasPassword ? "Leave blank to keep the current one." : null}>
              <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <PasswordInput value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </Field>
          </div>
        </Card>

        {error && <Alert>{error}</Alert>}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={saving}>
            Save settings
          </Button>
        </div>
      </form>
    </div>
  );
}
