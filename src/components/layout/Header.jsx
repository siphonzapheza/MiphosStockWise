import { useState } from 'react'
import { LogOut, Menu, User } from 'lucide-react'
import { useToast } from '../ui/toastContext'

export default function Header({ title, subtitle, onMenuClick, user, onSignOut }) {
  const toast = useToast()
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await onSignOut()
    } catch {
      toast.error('Sign-out failed', 'Could not sign you out. Please try again.')
      setSigningOut(false)
    }
  }

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '?'

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="hidden truncate text-sm text-slate-500 sm:block">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-right sm:block">
            <span className="block text-sm font-medium text-slate-900">{user?.name || 'Signed in'}</span>
            <span className="block text-xs capitalize text-slate-500">{user?.role || ''}</span>
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-sm font-semibold text-primary-800">
            {initials === '?' ? <User className="h-4 w-4" /> : initials}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Sign out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  )
}
