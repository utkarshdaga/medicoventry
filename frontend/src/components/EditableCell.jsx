import { useEffect, useRef, useState } from "react";
import { cx } from "./ui";

// Click-to-edit table cell. Enter / blur saves, Esc cancels.
export default function EditableCell({
  value,
  type = "text",
  options,
  step,
  onSave,
  formatDisplay,
  displayClassName = "",
  placeholder = "—",
  align = "left",
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef(null);

  useEffect(() => {
    setDraft(value ?? "");
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if (inputRef.current.select) inputRef.current.select();
    }
  }, [editing]);

  const commit = (nextValue = draft) => {
    setEditing(false);
    if (String(nextValue ?? "") !== String(value ?? "")) onSave(nextValue ?? "");
  };

  const cancel = () => {
    setDraft(value ?? "");
    setEditing(false);
  };

  const inputCls =
    "w-full h-8 px-2 text-sm rounded-md border border-brand-500 ring-2 ring-brand-500/20 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none " +
    (align === "right" ? "text-right tabular" : "");

  if (editing) {
    if (type === "select") {
      return (
        <select ref={inputRef} className={inputCls} value={draft} onChange={(e) => commit(e.target.value)} onBlur={cancel}>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        ref={inputRef}
        type={type}
        step={type === "number" ? step ?? "any" : undefined}
        className={inputCls}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") cancel();
        }}
      />
    );
  }

  const isEmpty = value === "" || value === null || value === undefined;

  return (
    <div
      onClick={() => setEditing(true)}
      className={cx(
        "min-h-8 flex items-center px-2 py-1 rounded-md cursor-text overflow-hidden hover:bg-gray-100 hover:ring-1 hover:ring-gray-200 dark:hover:bg-gray-800 dark:hover:ring-gray-700",
        align === "right" && "justify-end tabular",
        displayClassName
      )}
      title={isEmpty ? "Click to edit" : String(value)}
    >
      {isEmpty ? (
        <span className="text-gray-400 dark:text-gray-500 truncate">{placeholder}</span>
      ) : formatDisplay ? (
        formatDisplay(value)
      ) : (
        <span className="truncate block w-full">{value}</span>
      )}
    </div>
  );
}
