import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'

const styles = {
  success: { icon: CheckCircle2, classes: 'bg-emerald-50 border-emerald-300 text-emerald-900' },
  error: { icon: XCircle, classes: 'bg-red-50 border-red-300 text-red-900' },
  warning: { icon: AlertTriangle, classes: 'bg-amber-50 border-amber-300 text-amber-900' },
  info: { icon: Info, classes: 'bg-primary-50 border-primary-300 text-primary-900' },
}

export default function Alert({ type = 'info', title, children, onDismiss }) {
  const { icon: Icon, classes } = styles[type] || styles.info
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${classes}`} role="alert">
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="mt-0.5">{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
