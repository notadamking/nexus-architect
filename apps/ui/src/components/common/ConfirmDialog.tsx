import { AlertTriangle, X, AlertCircle, Info } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

const variantConfig: Record<string, { border: string; icon: string; iconBg: string; btn: string; Icon: typeof AlertTriangle }> = {
  danger: {
    border: 'border-error/20',
    icon: 'text-error',
    iconBg: 'bg-error/10',
    btn: 'bg-error hover:bg-error-dark text-white shadow-sm shadow-error/20',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-amber/20',
    icon: 'text-amber',
    iconBg: 'bg-amber/10',
    btn: 'bg-amber hover:bg-amber-dark text-bg-base shadow-sm shadow-amber/20',
    Icon: AlertTriangle,
  },
  default: {
    border: 'border-border-subtle',
    icon: 'text-accent',
    iconBg: 'bg-accent/10',
    btn: 'bg-accent hover:bg-accent-light text-bg-base shadow-sm shadow-accent/20',
    Icon: Info,
  },
};

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  onConfirm,
  onCancel,
  secondaryAction,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  const config = variantConfig[variant];
  const VariantIcon = config.Icon;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[1000] animate-fade-in"
      onClick={onCancel}
    >
      <div
        className={`bg-bg-secondary border rounded-2xl shadow-xl min-w-[340px] max-w-[440px] animate-scale-in ${config.border}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start gap-4 p-5 border-b border-border-subtle">
          {(variant === 'danger' || variant === 'warning') && (
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${config.iconBg}`}>
              <VariantIcon size={20} className={config.icon} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-[15px] font-semibold text-text-primary mb-1">{title}</h3>
            <p className="text-[13px] text-text-secondary leading-relaxed">{message}</p>
          </div>
          <button
            className="p-1.5 -mt-1 -mr-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            onClick={onCancel}
          >
            <X size={16} />
          </button>
        </div>

        {/* Actions */}
        <div
          className={`flex gap-2.5 p-4 bg-bg-primary/30 rounded-b-2xl ${
            secondaryAction ? 'justify-between' : 'justify-end'
          }`}
        >
          <button
            className="py-2.5 px-4 text-[13px] font-medium rounded-xl transition-all bg-bg-tertiary border border-border-subtle text-text-secondary hover:bg-bg-hover hover:text-text-primary hover:border-border"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <div className="flex gap-2.5">
            {secondaryAction && (
              <button
                className="py-2.5 px-4 text-[13px] font-medium rounded-xl transition-all bg-amber hover:bg-amber-dark text-bg-base shadow-sm"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </button>
            )}
            <button
              className={`py-2.5 px-4 text-[13px] font-medium rounded-xl transition-all ${config.btn}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
