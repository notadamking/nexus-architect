import { useEffect, useState } from 'react';
import { X, Info, CheckCircle, AlertTriangle, AlertCircle } from 'lucide-react';
import type { Toast as ToastType } from '../../store';

interface ToastProps {
  toast: ToastType;
  onDismiss: (id: string) => void;
}

const ICONS = {
  info: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  error: AlertCircle,
};

const COLORS = {
  info: {
    bg: 'bg-accent/10',
    border: 'border-accent/30',
    icon: 'text-accent',
    text: 'text-text-primary',
  },
  success: {
    bg: 'bg-green-500/10',
    border: 'border-green-500/30',
    icon: 'text-green-400',
    text: 'text-text-primary',
  },
  warning: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    icon: 'text-amber-400',
    text: 'text-text-primary',
  },
  error: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    icon: 'text-red-400',
    text: 'text-text-primary',
  },
};

export function Toast({ toast, onDismiss }: ToastProps) {
  const [isExiting, setIsExiting] = useState(false);
  const Icon = ICONS[toast.type];
  const colors = COLORS[toast.type];

  useEffect(() => {
    if (toast.autoHide && toast.duration) {
      const timer = setTimeout(() => {
        setIsExiting(true);
        // Wait for exit animation before actually dismissing
        setTimeout(() => onDismiss(toast.id), 200);
      }, toast.duration);

      return () => clearTimeout(timer);
    }
  }, [toast, onDismiss]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => onDismiss(toast.id), 200);
  };

  return (
    <div
      className={`
        ${colors.bg} ${colors.border} ${colors.text}
        border rounded-lg shadow-lg p-3 max-w-sm
        flex items-start gap-3
        transition-all duration-200 ease-out
        ${isExiting ? 'opacity-0 translate-x-4' : 'opacity-100 translate-x-0'}
        animate-slide-in-right
      `}
      role="alert"
    >
      <Icon size={18} className={`${colors.icon} flex-shrink-0 mt-0.5`} />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium leading-tight">{toast.title}</p>
        <p className="text-[12px] text-text-muted mt-1 leading-snug break-words">
          {toast.message}
        </p>
      </div>
      <button
        onClick={handleDismiss}
        className="flex-shrink-0 p-1 -m-1 hover:bg-white/5 rounded transition-colors"
        aria-label="Dismiss"
      >
        <X size={14} className="text-text-muted" />
      </button>
    </div>
  );
}
