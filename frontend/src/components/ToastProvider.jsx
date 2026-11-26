import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

function ToastItem({ toast, onDismiss }) {
  const popoverRef = useRef(null);
  const timerRef = useRef(null);
  const pausedRef = useRef(false);

  const startTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) {
        onDismiss(toast.id);
      }
    }, toast.duration || 4500);
  }, [onDismiss, toast.duration, toast.id]);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    try {
      if (typeof el.showPopover === "function") {
        el.showPopover();
      } else {
        el.classList.add(":popover-open");
      }
    } catch {
      el.classList.add(":popover-open");
    }

    if (typeof document.ariaNotify === "function") {
      try {
        document.ariaNotify(`${toast.title ? `${toast.title}: ` : ""}${toast.message}`);
      } catch {
        // Fallback handled by aria-live container
      }
    }

    startTimer();
    return () => {
      clearTimeout(timerRef.current);
      try {
        if (typeof el.hidePopover === "function" && el.matches(":popover-open")) {
          el.hidePopover();
        }
      } catch {
        // ignore
      }
    };
  }, [startTimer, toast.message, toast.title]);

  const handlePause = () => {
    pausedRef.current = true;
    clearTimeout(timerRef.current);
  };

  const handleResume = () => {
    pausedRef.current = false;
    startTimer();
  };

  const styles = {
    success: {
      container: "bg-white border-emerald-200 text-[#17251E]",
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />,
    },
    error: {
      container: "bg-white border-red-200 text-[#17251E]",
      icon: <AlertCircle className="h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />,
    },
    info: {
      container: "bg-white border-slate-200 text-[#17251E]",
      icon: <Info className="h-5 w-5 text-[#14532D] shrink-0" aria-hidden="true" />,
    },
  };

  const variant = styles[toast.type] || styles.info;

  return (
    <div
      ref={popoverRef}
      id={`toast-${toast.id}`}
      popover="manual"
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
      className={`eco-toast pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 p-3.5 shadow-lg ${variant.container}`}
    >
      {variant.icon}
      <div className="min-w-0 flex-1 text-sm">
        {toast.title && <p className="font-semibold text-[#17251E]">{toast.title}</p>}
        <p className="text-slate-600 break-words">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        {...{
          popovertarget: `toast-${toast.id}`,
          popovertargetaction: "hide",
        }}
        aria-label="Close notification"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [liveMessage, setLiveMessage] = useState("");

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ type = "info", title = "", message, duration = 4500 }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message, duration }]);
    setLiveMessage(`${title ? `${title}. ` : ""}${message}`);
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, dismissToast }}>
      {children}
      {/* Centralized accessible live-region fallback */}
      <p className="visually-hidden" id="toast-live-context">
        Screen reader notifications
      </p>
      <div
        className="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
        aria-describedby="toast-live-context"
      >
        {liveMessage}
      </div>
      {/* Consistent top-right toast region */}
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2.5 sm:top-4 sm:bottom-auto"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
