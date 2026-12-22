import { forwardRef, useEffect, useRef, useState } from "react";
import { AlertTriangle, CircleAlert, CircleCheck, Eye, EyeOff, Loader2, X } from "lucide-react";

export function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

// ── Button ────────────────────────────────────────────────────────────────
const BUTTON_VARIANTS = {
  primary:
    "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500",
  secondary:
    "bg-white text-gray-700 border border-gray-300 shadow-sm hover:bg-gray-50 active:bg-gray-100 dark:bg-gray-900 dark:text-gray-200 dark:border-gray-700 dark:hover:bg-gray-800",
  ghost:
    "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 active:bg-red-800",
  "danger-outline":
    "bg-white text-red-600 border border-red-200 hover:bg-red-50 dark:bg-transparent dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/10",
};
const BUTTON_SIZES = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-9 px-3.5 text-sm gap-2",
  lg: "h-11 px-5 text-base gap-2",
  icon: "h-8 w-8 justify-center",
};

export const Button = forwardRef(function Button(
  { variant = "secondary", size = "md", className, loading, icon: Icon, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-950",
        "disabled:opacity-50 disabled:pointer-events-none",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4 shrink-0" /> : null}
      {children}
    </button>
  );
});

// ── Form controls ─────────────────────────────────────────────────────────
export const inputClass =
  "w-full h-9 px-3 text-sm rounded-lg border border-gray-300 bg-white text-gray-900 placeholder-gray-400 shadow-sm transition-colors " +
  "focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 " +
  "dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100 dark:placeholder-gray-500 disabled:opacity-60";

export const Input = forwardRef(function Input({ className, icon: Icon, ...props }, ref) {
  if (!Icon) return <input ref={ref} className={cx(inputClass, className)} {...props} />;
  return (
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
      <input ref={ref} className={cx(inputClass, "pl-9", className)} {...props} />
    </div>
  );
});

export function Select({ className, children, ...props }) {
  return (
    <select className={cx(inputClass, "pr-8 cursor-pointer", className)} {...props}>
      {children}
    </select>
  );
}

export const PasswordInput = forwardRef(function PasswordInput({ className, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input ref={ref} type={visible ? "text" : "password"} className={cx(inputClass, "pr-10", className)} {...props} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
});

export function Field({ label, required, hint, children, className }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">{hint}</span>}
    </label>
  );
}

// ── Badges ────────────────────────────────────────────────────────────────
export function CategoryBadge({ category, className }) {
  const isPmbi = category === "PMBI";
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        isPmbi
          ? "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30"
          : "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30",
        className
      )}
    >
      <span className={cx("w-1.5 h-1.5 rounded-full", isPmbi ? "bg-[#257de0]" : "bg-[#f47230]")} />
      {isPmbi ? "PMBI" : "Private"}
    </span>
  );
}

const STATUS_TONES = {
  good: { cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300", Icon: CircleCheck },
  warning: { cls: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300", Icon: AlertTriangle },
  critical: { cls: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300", Icon: CircleAlert },
  neutral: { cls: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300", Icon: null },
};

// Status always carries an icon + label, never color alone.
export function StatusPill({ tone = "neutral", children, className }) {
  const { cls, Icon } = STATUS_TONES[tone];
  return (
    <span className={cx("inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap", cls, className)}>
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      {children}
    </span>
  );
}

export function Kbd({ children }) {
  return (
    <kbd className="inline-flex items-center px-1.5 h-5 rounded border border-gray-300 bg-gray-50 text-[11px] font-medium text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
      {children}
    </kbd>
  );
}

// ── Layout ────────────────────────────────────────────────────────────────
export function Card({ className, children, ...props }) {
  return (
    <div
      className={cx(
        "bg-white border border-gray-200 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:bg-gray-900 dark:border-gray-800",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className }) {
  return (
    <div className={cx("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        {description && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">{title}</h1>
        {description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cx("flex flex-col items-center justify-center text-center px-6 py-12", className)}>
      {Icon && (
        <div className="w-11 h-11 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5 text-gray-400 dark:text-gray-500" />
        </div>
      )}
      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{title}</p>
      {description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={cx("w-5 h-5 animate-spin text-gray-400", className)} />;
}

export function LoadingBlock({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500 dark:text-gray-400">
      <Spinner className="w-4 h-4" /> {label}
    </div>
  );
}

export function Alert({ tone = "critical", title, children, onDismiss, className }) {
  const styles = {
    critical: "bg-red-50 border-red-200 text-red-800 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-300",
    warning: "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-200",
    good: "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300",
  }[tone];
  const Icon = tone === "good" ? CircleCheck : tone === "warning" ? AlertTriangle : CircleAlert;
  return (
    <div className={cx("flex gap-3 px-4 py-3 rounded-lg border text-sm", styles, className)}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0 whitespace-pre-line">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        {children}
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="shrink-0 opacity-60 hover:opacity-100" aria-label="Dismiss">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// ── Overlays ──────────────────────────────────────────────────────────────
function useEscape(onClose) {
  // Latest callback in a ref so the listener is attached once, not on every render
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    const handler = (e) => e.key === "Escape" && latest.current?.();
    // Next tick, so the keypress that opened the overlay can't also close it
    const id = setTimeout(() => window.addEventListener("keydown", handler), 0);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", handler);
    };
  }, []);
}

export function Modal({ title, description, onClose, children, footer, size = "md" }) {
  useEscape(onClose);
  const width = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/40 backdrop-blur-[2px] animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cx(
          "w-full max-h-[85vh] flex flex-col bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 animate-pop-in",
          width
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
            {description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</p>}
          </div>
          {onClose && (
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="px-5 pb-5 overflow-auto">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Sheet({ title, description, onClose, children, footer }) {
  useEscape(onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-gray-950/30 animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg h-full flex flex-col bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 shadow-2xl animate-sheet-in"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
            {description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</p>}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-gray-800">{footer}</div>
        )}
      </div>
    </div>
  );
}

// Two-step "are you sure → admin password" confirmation used by delete-all actions.
export function PasswordConfirmModal({ title, warning, confirmLabel, onClose, onConfirm }) {
  const [step, setStep] = useState("confirm");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onConfirm(password);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  if (step === "confirm") {
    return (
      <Modal
        title={title}
        onClose={onClose}
        size="sm"
        footer={
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="danger" onClick={() => setStep("password")}>
              Yes, continue
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          <div className="w-9 h-9 shrink-0 rounded-full bg-red-50 dark:bg-red-500/10 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-300 space-y-2">{warning}</div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Enter admin password" description="This permanently deletes the data. A database backup is saved first." onClose={onClose} size="sm">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <PasswordInput autoFocus value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting} disabled={!password}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
