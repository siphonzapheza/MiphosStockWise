import { useId } from 'react'

const baseField =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:bg-slate-50 disabled:text-slate-500'

export function Label({ htmlFor, children, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">({hint})</span>}
    </label>
  )
}

export function ErrorText({ children }) {
  if (!children) return null
  return <p className="mt-1.5 text-sm text-red-600">{children}</p>
}

function Field({ label, hint, error, id, className = '', children }) {
  return (
    <div className={className}>
      {label && <Label htmlFor={id} hint={hint}>{label}</Label>}
      {children}
      <ErrorText>{error}</ErrorText>
    </div>
  )
}

export function Input({ label, hint, error, id, className = '', ...props }) {
  const autoId = useId()
  const fieldId = id || autoId
  return (
    <Field label={label} hint={hint} error={error} id={fieldId} className={className}>
      <input id={fieldId} className={baseField} aria-invalid={!!error} {...props} />
    </Field>
  )
}

export function Select({ label, hint, error, id, className = '', children, ...props }) {
  const autoId = useId()
  const fieldId = id || autoId
  return (
    <Field label={label} hint={hint} error={error} id={fieldId} className={className}>
      <select id={fieldId} className={baseField} aria-invalid={!!error} {...props}>
        {children}
      </select>
    </Field>
  )
}

export function Textarea({ label, hint, error, id, className = '', rows = 3, ...props }) {
  const autoId = useId()
  const fieldId = id || autoId
  return (
    <Field label={label} hint={hint} error={error} id={fieldId} className={className}>
      <textarea id={fieldId} rows={rows} className={baseField} aria-invalid={!!error} {...props} />
    </Field>
  )
}
