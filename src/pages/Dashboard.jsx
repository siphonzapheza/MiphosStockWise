import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, Coins, PackagePlus, ShoppingCart, TriangleAlert } from 'lucide-react'
import SummaryCard from '../components/ui/SummaryCard'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import DataTable from '../components/ui/DataTable'
import { useAuth } from '../lib/AuthProvider'
import { supabase } from '../lib/supabase'
import { zar } from '../lib/format'

function money(value) {
  return zar(value)
}

const movementMeta = {
  initial: { label: 'Initial stock', tone: 'info' },
  stock_in: { label: 'Stock received', tone: 'success' },
  sale: { label: 'Sale', tone: 'neutral' },
  correction: { label: 'Correction', tone: 'warning' },
}

export default function Dashboard() {
  const { profile } = useAuth()
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setLoadError(false)
    const [prodRes, salesRes, movRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, name, cost_price, selling_price, stock_quantity, low_stock_threshold, is_active')
        .order('stock_quantity', { ascending: true }),
      supabase
        .from('sales')
        .select('id, total_amount, created_at')
        .gte('created_at', new Date().toISOString().slice(0, 10))
        .order('created_at', { ascending: false }),
      supabase
        .from('stock_movements')
        .select('id, change_type, quantity_change, created_at, products (name)')
        .order('created_at', { ascending: false })
        .limit(8),
    ])
    if (prodRes.error || salesRes.error || movRes.error) {
      setLoadError(true)
      setLoading(false)
      return
    }
    setProducts(prodRes.data || [])
    setSales(salesRes.data || [])
    setMovements(movRes.data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const active = products.filter((p) => p.is_active)
  const lowStock = active.filter((p) => p.stock_quantity <= p.low_stock_threshold)
  const revenueToday = sales.reduce((sum, s) => sum + Number(s.total_amount), 0)
  // Stock value: what the shelf is worth at selling price.
  const stockValue = active.reduce((sum, p) => sum + Number(p.selling_price) * p.stock_quantity, 0)

  if (loadError) {
    return (
      <Card>
        <ErrorState
          title="Could not load your dashboard"
          description="Check your connection and try again."
          onRetry={loadData}
        />
      </Card>
    )
  }

  const hasProducts = active.length > 0

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Products in catalogue" value={loading ? '…' : active.length} icon={Boxes} />
        <SummaryCard label="Low-stock products" value={loading ? '…' : lowStock.length} icon={TriangleAlert} tone="warning" />
        <SummaryCard label="Sales today" value={loading ? '…' : sales.length} icon={ShoppingCart} />
        <SummaryCard label="Revenue today" value={loading ? '…' : money(revenueToday)} icon={PackagePlus} tone="success" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Low-stock alerts"
            subtitle="Products at or below their low-stock threshold"
          />
          {!hasProducts ? (
            <EmptyState
              icon={TriangleAlert}
              title="No stock alerts to show"
              description="Once your products are added and stock runs low, they will appear here so you never miss a reorder."
            />
          ) : loading ? (
            <CardBody><p className="text-sm text-slate-500">Loading…</p></CardBody>
          ) : lowStock.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="All good"
              description="No products are at or below their alert level right now."
            />
          ) : (
            <CardBody>
              <ul className="divide-y divide-slate-100">
                {lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate text-sm font-medium text-slate-800">{p.name}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge tone={p.stock_quantity === 0 ? 'danger' : 'warning'}>
                        {p.stock_quantity === 0 ? 'Out of stock' : `${p.stock_quantity} left`}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent stock movements"
            subtitle="The latest changes across your catalogue"
            action={<Link to="/movements" className="text-sm font-medium text-primary-700 hover:text-primary-800">View all</Link>}
          />
          {!hasProducts && !loading ? (
            <EmptyState
              icon={Boxes}
              title="No activity yet"
              description="Movements appear as soon as you add products and record sales."
            />
          ) : loading ? (
            <CardBody><p className="text-sm text-slate-500">Loading…</p></CardBody>
          ) : movements.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="No movements yet"
              description="Movements appear as soon as you add products and record sales."
            />
          ) : (
            <CardBody>
              <ul className="divide-y divide-slate-100">
                {movements.map((m) => {
                  const meta = movementMeta[m.change_type] || { label: m.change_type, tone: 'neutral' }
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-800">
                          {m.products?.name || '—'}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {new Date(m.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <span className={`w-10 text-right text-sm font-medium tabular-nums ${m.quantity_change > 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                          {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </CardBody>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent sales"
            subtitle="Sales recorded today"
            action={<Link to="/reports" className="text-sm font-medium text-primary-700 hover:text-primary-800">View reports</Link>}
          />
          {!loading && sales.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title={hasProducts ? 'No sales yet today' : 'No sales yet'}
              description={
                hasProducts
                  ? 'Record your first sale from the Record Sale page.'
                  : 'Add products first, then record your first sale.'
              }
            />
          ) : (
            <CardBody className="p-0">
              <DataTable
                columns={[
                  {
                    key: 'created_at',
                    header: 'Time',
                    render: (row) => new Date(row.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
                  },
                  { key: 'total_amount', header: 'Total', className: 'text-right tabular-nums', render: (row) => money(row.total_amount) },
                ]}
                rows={sales.slice(0, 6)}
                rowKey={(row) => row.id}
              />
            </CardBody>
          )}
        </Card>

        <SummaryCard
          label="Current stock value"
          subtext="Your whole shelf at selling prices"
          value={loading ? '…' : money(stockValue)}
          icon={Coins}
          tone="default"
        />
      </div>

      {!hasProducts && !loading && (
        <Card>
          <CardHeader
            title={`Welcome${profile ? `, ${profile.full_name.split(' ')[0]}` : ''}`}
            subtitle="Your business area is empty. Set it up in two steps."
          />
          <CardBody>
            <ol className="list-inside list-decimal space-y-2 text-sm text-slate-600">
              <li>
                Add your first product on the Products page — name, prices, and starting stock.
              </li>
              <li>
                Record your first sale from the Record Sale page — stock reduces automatically.
              </li>
            </ol>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/products"><Button><Boxes className="h-4 w-4" />Go to Products</Button></Link>
              <Link to="/sale"><Button variant="secondary"><ShoppingCart className="h-4 w-4" />Record a sale</Button></Link>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
