import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import { createContext, useCallback, useContext, type ReactNode } from "react";

type ToastTone = "info" | "success" | "warning";

type ToastContextValue = {
  pushToast: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue>({ pushToast: () => undefined });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const pushToast = useCallback((message: string, tone: ToastTone = "info") => {
    if (tone === "success") toast.success(message);
    else if (tone === "warning") toast.warning(message);
    else toast.info(message);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <GlassToaster
        side="bottom"
        align="end"
        gather={false}
        labels={{ less: "收起", clear: "清空" }}
      />
    </ToastContext.Provider>
  );
}
