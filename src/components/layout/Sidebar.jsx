import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  Boxes,
  History,
  LayoutDashboard,
  ShoppingCart,
  UserCog,
  Users,
  X,
} from 'lucide-react'

const navSections = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operations',
    items: [
      { to: '/products', label: 'Products', icon: Boxes },
      { to: '/sale', label: 'Record Sale', icon: ShoppingCart },
      { to: '/movements', label: 'Stock Movements', icon: History },
    ],
  },
  {
    label: 'Business',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3 },
      { to: '/staff', label: 'Staff Management', icon: Users, ownerOnly: true },
    ],
  },
]

export default function Sidebar({ open, onClose, user, currentPath }) {
  const isOwner = user?.role === 'owner'
  const sections = navSections.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.ownerOnly || isOwner),
  }))

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-primary-950 text-primary-100 transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 font-bold text-primary-950">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight text-white">StockWise</span>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-primary-300 hover:bg-primary-900 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {sections.map(
            (section) =>
              section.items.length > 0 && (
                <div key={section.label}>
                  <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-primary-400">
                    {section.label}
                  </p>
                  <ul className="space-y-1">
                    {section.items.map(({ to, label, icon: Icon }) => {
                      const active = currentPath === to
                      return (
                        <li key={to}>
                          <NavLink
                            to={to}
                            onClick={onClose}
                            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                              active
                                ? 'bg-primary-800 text-white shadow-sm'
                                : 'text-primary-200 hover:bg-primary-900 hover:text-white'
                            }`}
                          >
                            <Icon className="h-[18px] w-[18px] shrink-0" />
                            {label}
                          </NavLink>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
          )}
        </nav>

        <div className="border-t border-primary-900 px-3 py-4">
          <NavLink
            to="/settings"
            onClick={onClose}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              currentPath === '/settings'
                ? 'bg-primary-800 text-white'
                : 'text-primary-200 hover:bg-primary-900 hover:text-white'
            }`}
          >
            <UserCog className="h-[18px] w-[18px] shrink-0" />
            Settings
          </NavLink>
        </div>
      </aside>
    </>
  )
}
