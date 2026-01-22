import { useStore } from '../../store';
import { Toast } from './Toast';

/**
 * ToastContainer renders all active toast notifications.
 * Positioned in the bottom-right corner of the viewport.
 * Toasts stack from bottom to top with the newest on top.
 */
export function ToastContainer() {
  const toasts = useStore((s) => s.views.toasts);
  const removeToast = useStore((s) => s.removeToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-2 pointer-events-none"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast toast={toast} onDismiss={removeToast} />
        </div>
      ))}
    </div>
  );
}
