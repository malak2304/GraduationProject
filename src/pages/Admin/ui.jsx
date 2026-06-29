import React, { createContext, useContext, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

/* ──────────────────────────── Buttons ──────────────────────────── */
const VARIANTS = {
  primary: 'bg-[#4B698B] hover:bg-[#3c5573] text-white',
  brand: 'bg-[#965C3F] hover:bg-[#7a4a32] text-white',
  danger: 'bg-[#c0564b] hover:bg-[#a8453c] text-white',
  success: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  ghost: 'bg-white/10 hover:bg-white/20 text-white border border-white/15',
};

export function Btn({ variant = 'primary', className = '', disabled, children, ...rest }) {
  return (
    <button
      disabled={disabled}
      className={`rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ──────────────────────────── Inputs ──────────────────────────── */
export function Field({ label, className = '', ...rest }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      {label && <span className="text-white/70 text-xs font-medium">{label}</span>}
      <input
        className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-white text-sm placeholder-white/40 focus:outline-none focus:border-white/50 transition"
        {...rest}
      />
    </label>
  );
}

export function Select({ label, options, className = '', children, ...rest }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      {label && <span className="text-white/70 text-xs font-medium">{label}</span>}
      <select
        className="rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-white/50 transition [&>option]:bg-[#2a2335]"
        {...rest}
      >
        {children ?? options?.map((o) => (
          <option key={typeof o === 'string' ? o : o.value} value={typeof o === 'string' ? o : o.value}>
            {typeof o === 'string' ? o : o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ──────────────────────────── Card / panel ──────────────────────────── */
export function Panel({ title, action, children, className = '' }) {
  return (
    <div className={`rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h3 className="text-white font-semibold">{title}</h3>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

/* ──────────────────────────── Modal ──────────────────────────── */
export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  // Render to <body> so a transformed/filtered ancestor (e.g. backdrop-blur on a
  // Panel) can't trap our fixed overlay and shrink the dim layer into a box.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className={`relative w-full ${maxWidth} rounded-2xl bg-gradient-to-b from-[#3a3147] to-[#241f30] border border-white/15 shadow-2xl`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h3 className="text-white font-semibold">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ──────────────────────────── Confirm dialog ──────────────────────────── */
export function Confirm({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete', loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-white/75 text-sm mb-6">{message}</p>
      <div className="flex justify-end gap-3">
        <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
        <Btn variant="danger" onClick={onConfirm} disabled={loading}>
          {loading ? '...' : confirmLabel}
        </Btn>
      </div>
    </Modal>
  );
}

/* ──────────────────────────── Data state wrapper ──────────────────────────── */
export function DataState({ loading, error, empty, emptyText = 'Nothing here yet.', children }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <i className="fa-solid fa-spinner animate-spin text-white/60 text-2xl" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <i className="fa-solid fa-triangle-exclamation text-white/30 text-2xl" />
        <p className="text-white/60 text-sm">{error}</p>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <i className="fa-regular fa-folder-open text-white/30 text-2xl" />
        <p className="text-white/50 text-sm">{emptyText}</p>
      </div>
    );
  }
  return children;
}

/* ──────────────────────────── Table ──────────────────────────── */
export function Table({ columns, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-white/50 text-left border-b border-white/10">
            {columns.map((c) => (
              <th key={c} className="px-3 py-3 font-medium whitespace-nowrap">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">{children}</tbody>
      </table>
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'bg-white/10 text-white/70',
    green: 'bg-emerald-400/15 text-emerald-200',
    amber: 'bg-amber-400/15 text-amber-200',
    red: 'bg-red-400/15 text-red-200',
    blue: 'bg-sky-400/15 text-sky-200',
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/* ──────────────────────────── Toast ──────────────────────────── */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-6 right-6 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl px-4 py-3 text-sm text-white shadow-lg backdrop-blur-md border ${
              t.type === 'error' ? 'bg-red-500/80 border-red-300/40' : 'bg-emerald-600/80 border-emerald-300/40'
            }`}
          >
            <i className={`fa-solid ${t.type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'} mr-2`} />
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Pull a human message out of an axios error. */
export const errMsg = (e, fallback = 'Something went wrong.') =>
  e?.response?.data?.message || e?.message || fallback;
