import { useCallback, useRef, useState } from 'react'
import Alert from './Alert'
import ToastContext from './toastContext'

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    (type, title, message) => {
      const id = ++idRef.current
      setToasts((list) => [...list, { id, type, title, message }])
      setTimeout(() => dismiss(id), 5000)
    },
    [dismiss]
  )

  const api = {
    success: (title, message) => notify('success', title, message),
    error: (title, message) => notify('error', title, message),
    warning: (title, message) => notify('warning', title, message),
    info: (title, message) => notify('info', title, message),
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pb-4 sm:items-end sm:px-6 sm:pb-6">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-sm shadow-dropdown">
            <Alert type={t.type} title={t.title} onDismiss={() => dismiss(t.id)}>
              {t.message}
            </Alert>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
