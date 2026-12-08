import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { useAuth } from '../../lib/AuthProvider'

const titles = {
  '/dashboard': { title: 'Dashboard', subtitle: 'A quick view of how your business is doing' },
  '/products': { title: 'Products', subtitle: 'Your product catalogue and stock levels' },
  '/sale': { title: 'Record Sale', subtitle: 'Sell products and stock is reduced automatically' },
  '/movements': { title: 'Stock Movements', subtitle: 'Every stock change, logged and explained' },
  '/reports': { title: 'Reports', subtitle: 'Sales and inventory performance over time' },
  '/staff': { title: 'Staff Management', subtitle: 'Manage who can access your business' },
  '/settings': { title: 'Settings', subtitle: 'Business details and preferences' },
}

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { profile, signOut } = useAuth()

  const user = profile
    ? { name: profile.full_name, role: profile.role }
    : { name: 'Signed in', role: '' }

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  const meta = titles[location.pathname] || { title: 'StockWise', subtitle: '' }

  return (
    <div className="min-h-screen">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} user={user} currentPath={location.pathname} />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Header
          title={meta.title}
          subtitle={meta.subtitle}
          onMenuClick={() => setMenuOpen(true)}
          user={user}
          onSignOut={signOut}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
