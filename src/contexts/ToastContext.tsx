import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const icon = (type: ToastType) => {
    if (type === 'success') return <CheckCircle2 className="h-5 w-5 text-brand-green" />;
    if (type === 'error') return <AlertCircle className="h-5 w-5 text-danger" />;
    return <Info className="h-5 w-5 text-navy" />;
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:right-4">
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="toast-enter pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl bg-white px-4 py-3 text-sm text-ink shadow-float ring-1 ring-line"
          >
            <span className="mt-0.5 shrink-0">{icon(t.type)}</span>
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              className="rounded p-0.5 text-ink-muted hover:bg-mist"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
