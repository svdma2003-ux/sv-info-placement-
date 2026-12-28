import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../types/crm';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-lg bg-white ${
              isSuccess
                ? 'border-emerald-200 text-slate-800'
                : isError
                  ? 'border-red-200 text-slate-800'
                  : 'border-slate-200 text-slate-800'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            ) : isError ? (
              <AlertCircle className="h-4 w-4 text-[#DC2626] mt-0.5 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-[#0F1E3A] mt-0.5 shrink-0" />
            )}
            <p className="flex-1 leading-snug font-medium">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
