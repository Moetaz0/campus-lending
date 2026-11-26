import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import PixelIcon from "./PixelIcon.jsx";

// ---- status pill (pixel border, tinted fill, readable dark text) ----------------
const STATUS_STYLES = {
  PENDING: { bg: "#fff4cc", fg: "#6b4a00", bd: "#d99a00" },
  APPROVED: { bg: "#dcf5e3", fg: "#14532d", bd: "#2f9e44" },
  REJECTED: { bg: "#fde2ea", fg: "#7a1237", bd: "#d6336c" },
  RETURNED: { bg: "#e0ebff", fg: "#173a8a", bd: "#3b7ddd" },
  OVERDUE: { bg: "#ffe3d1", fg: "#7a2e0a", bd: "#e8590c" },
  ACTIVE: { bg: "#dcf5e3", fg: "#14532d", bd: "#2f9e44" },
  MAINTENANCE: { bg: "#fff4cc", fg: "#6b4a00", bd: "#d99a00" },
  RETIRED: { bg: "#e8ebf1", fg: "#3a4258", bd: "#8791a8" },
  EQUIPMENT: { bg: "#e0ebff", fg: "#173a8a", bd: "#3b7ddd" },
  ROOM: { bg: "#efe3ff", fg: "#4a1d86", bd: "#8b5cf6" },
  STUDENT: { bg: "#e0ebff", fg: "#173a8a", bd: "#3b7ddd" },
  STAFF: { bg: "#dcf5e3", fg: "#14532d", bd: "#2f9e44" },
  ADMIN: { bg: "#efe3ff", fg: "#4a1d86", bd: "#8b5cf6" },
};

export function StatusPill({ value }) {
  const s = STATUS_STYLES[value] || STATUS_STYLES.RETIRED;
  return (
    <span className="px-pill" style={{ "--bg": s.bg, "--fg": s.fg, "--bd": s.bd }}>
      {value === "OVERDUE" && <span className="px-blink inline-block w-1.5 h-1.5" style={{ background: s.bd }} aria-hidden />}
      {value}
    </span>
  );
}

// ---- stock meter: 10 stepped blocks --------------------------------------------
export function StockMeter({ available, total }) {
  const filled = total ? Math.round((available / total) * 10) : 0;
  const color = available === 0 ? "#d6336c" : available / total <= 0.34 ? "#d99a00" : "#2f9e44";
  return (
    <div className="flex items-center gap-2" title={`${available} of ${total} available`}>
      <div className="flex gap-px" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="w-1.5 h-3" style={{ background: i < filled ? color : "#dbe1ec" }} />
        ))}
      </div>
      <span className="text-sm tabular-nums font-bold">{available}<span className="text-muted font-normal">/{total}</span></span>
    </div>
  );
}

// ---- layout bits ------------------------------------------------------------------
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="pixel-title text-xl sm:text-2xl">{title}</h1>
        {subtitle && <p className="text-muted mt-1 max-w-prose">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="py-14 text-center">
      <PixelIcon name="crate" size={5} className="mx-auto text-line px-bob" />
      <p className="font-bold mt-4">{title}</p>
      {children && <p className="text-muted mt-1">{children}</p>}
    </div>
  );
}

export function Spinner({ label = "Loading" }) {
  return (
    <div className="py-14 flex items-center justify-center gap-3 text-muted" role="status">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-2 h-2 bg-brand px-blink" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </span>
      {label}
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  );
}

export function Button({ variant, size, className = "", ...props }) {
  const v = variant === "primary" ? "px-btn-primary" : variant === "danger" ? "px-btn-danger" : "";
  return <button type="button" className={`px-btn ${v} ${size === "sm" ? "px-btn-sm" : ""} ${className}`} {...props} />;
}

// ---- modal (opens with a small stepped pop, closes on Esc / backdrop) --------------
export function Modal({ open, title, onClose, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <div className="fixed inset-0 bg-navy/60" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`px-card px-card-ink relative w-full ${wide ? "max-w-2xl" : "max-w-lg"} p-6 my-8`}
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <h2 className="pixel-title text-lg">{title}</h2>
              <button type="button" onClick={onClose} className="text-muted hover:text-ink p-1" aria-label="Close dialog">
                <PixelIcon name="cross" size={2} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---- toasts --------------------------------------------------------------------------
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const notify = useCallback((message, type = "success") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 6000 : 3500);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[min(24rem,calc(100vw-2rem))]" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.15 }}
              className="px-card px-card-ink flex items-start gap-3 p-3 text-sm"
              role={t.type === "error" ? "alert" : "status"}
            >
              <PixelIcon
                name={t.type === "error" ? "alert" : "check"}
                size={2}
                className={t.type === "error" ? "text-red-600 shrink-0" : "text-green-700 shrink-0"}
              />
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const fmtDate = (iso) =>
  new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString(undefined, {
    day: "numeric", month: "short", year: "numeric",
  });
export const fmtDateTime = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
