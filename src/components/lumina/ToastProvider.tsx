import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

type ToastTone = "info" | "success" | "warning";

type ToastEntry = {
  id: number;
  tone: ToastTone;
  message: string;
};

type ToastContextValue = {
  pushToast: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue>({ pushToast: () => undefined });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const pushToast = useCallback((message: string, tone: ToastTone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {toasts.length > 0 && typeof document !== "undefined"
        ? createPortal(
            <div className="ui-toast-region" role="status" aria-live="polite">
              {toasts.map((toast) => (
                <div key={toast.id} className="lg-glass ui-toast-pill">
                  {toast.tone === "success" ? <CheckCircle2 size={15} style={{ color: "var(--accent-emerald)", position: "relative", zIndex: 2 }} /> : null}
                  {toast.tone === "info" ? <Info size={15} style={{ color: "var(--accent-blue)", position: "relative", zIndex: 2 }} /> : null}
                  {toast.tone === "warning" ? <AlertTriangle size={15} style={{ color: "var(--accent-amber)", position: "relative", zIndex: 2 }} /> : null}
                  <span style={{ position: "relative", zIndex: 2 }}>{toast.message}</span>
                  <button
                    type="button"
                    aria-label="关闭提示"
                    onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
                    style={{
                      position: "relative",
                      zIndex: 2,
                      border: 0,
                      background: "transparent",
                      padding: 2,
                      display: "inline-flex",
                      cursor: "pointer",
                      color: "var(--ink-tertiary)",
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}
