import { useEffect, useMemo, useState } from 'react'
import { BarChart3, Boxes } from 'lucide-react'
import SummaryCard from '../components/ui/SummaryCard'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Badge from '../components/ui/Badge'
import { FilterSelect } from '../components/ui/SearchInput'
import { supabase } from '../lib/supabase'
import { zar } from '../lib/format'

function money(value) {
  return zar(value)
}

const rangeOptions = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
]

export default function Reports() {
  const [range, setRange] = useState('today')
  const [sales, setSales] = useState([])
  const [saleItems, setSaleItems] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setLoadError(false)
    // Load 30 days of sales + lines; the chosen range filters client-side.
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const [salesRes, itemsRes, prodRes] = await Promise.all([
      supabase
        .from('sales')
        .select('id, total_amount, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false }),
      supabase
        .from('sale_items')
        .select('id, quantity, unit_price, sale_id, product_id, products (name)'),
      supabase
        .from('products')
        .select('id, name, cost_price, selling_price, stock_quantity, low_stock_threshold, is_active')
        .order('name', { ascending: true }),
    ])
    if (salesRes.error || itemsRes.error || prodRes.error) {
      setLoadError(true)
      setLoading(false)
      return
    }
    setSales(salesRes.data || [])
    setSaleItems(itemsRes.data || [])
    setProducts(prodRes.data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const report = useMemo(() => {
    const cutoff = new Date()
    cutoff.setHours(0, 0, 0, 0)
    if (range === 'week') cutoff.setDate(cutoff.getDate() - 6)
    if (range === 'month') cutoff.setDate(cutoff.getDate() - 29)

    const rangeSales = sales.filter((s) => new Date(s.created_at) >= cutoff)
    const saleIds = new Set(rangeSales.map((s) => s.id))
    const rangeItems = saleItems.filter((i) => saleIds.has(i.sale_id))

    const revenue = rangeSales.reduce((sum, s) => sum + Number(s.total_amount), 0)
    const itemsSold = rangeItems.reduce((sum, i) => sum + i.quantity, 0)

    const perDay = {}
    rangeSales.forEach((s) => {
      const day = s.created_at.slice(0, 10)
      perDay[day] = (perDay[day] || 0) + Number(s.total_amount)
    })

    const perProduct = {}
    rangeItems.forEach((i) => {
      const name = i.products?.name || 'Unknown'
      perProduct[name] = (perProduct[name] || 0) + i.quantity
    })
    const topProducts = Object.entries(perProduct)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    return {
      revenue,
      itemsSold,
      salesCount: rangeSales.length,
      avgSale: rangeSales.length ? revenue / rangeSales.length : 0,
      perDay: Object.entries(perDay).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      topProducts,
    }
  }, [sales, saleItems, range])

  const inventory = useMemo(() => {
    const active = products.filter((p) => p.is_active)
    const stockValue = active.reduce((sum, p) => sum + Number(p.selling_price) * p.stock_quantity, 0)
    const costValue = active.reduce((sum, p) => sum + Number(p.cost_price) * p.stock_quantity, 0)
    const lowStock = active.filter((p) => p.stock_quantity <= p.low_stock_threshold)
    return { stockValue, costValue, lowStock, productCount: active.length }
  }, [products])

  if (loadError) {
    return (
      <Card>
        <ErrorState
          title="Could not load reports"
          description="Check your connection and try again."
          onRetry={loadData}
        />
      </Card>
    )
  }

  const empty = !loading && report.salesCount === 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Showing results for</p>
        <FilterSelect label="Report period" value={range} onChange={setRange} options={rangeOptions} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total revenue" value={loading ? '…' : money(report.revenue)} />
        <SummaryCard label="Items sold" value={loading ? '…' : report.itemsSold} />
        <SummaryCard label="Number of sales" value={loading ? '…' : report.salesCount} />
        <SummaryCard label="Average sale value" value={loading ? '…' : money(report.avgSale)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SummaryCard
          label="Inventory value (selling prices)"
          subtext={`${inventory.productCount} product${inventory.productCount === 1 ? '' : 's'} on the shelf`}
          value={loading ? '…' : money(inventory.stockValue)}
        />
        <SummaryCard
          label="Inventory value (cost prices)"
          subtext="What the stock on the shelf cost you"
          value={loading ? '…' : money(inventory.costValue)}
        />
      </div>

      <Card>
        <CardHeader
          title="Low-stock products"
          subtitle="At or below their alert level — consider reordering"
        />
        {loading ? (
          <CardBody><p className="text-sm text-slate-500">Loading…</p></CardBody>
        ) : inventory.lowStock.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title={inventory.productCount === 0 ? 'No products yet' : 'All good'}
            description={
              inventory.productCount === 0
                ? 'Add products to start tracking stock levels.'
                : 'No products are at or below their alert level right now.'
            }
          />
        ) : (
          <CardBody>
            <ul className="divide-y divide-slate-100">
              {inventory.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-sm font-medium text-slate-800">{p.name}</span>
                  <Badge tone={p.stock_quantity === 0 ? 'danger' : 'warning'}>
                    {p.stock_quantity === 0 ? 'Out of stock' : `${p.stock_quantity} left`}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardBody>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sales per day" subtitle="Revenue across the selected period" />
          {empty ? (
            <EmptyState
              icon={BarChart3}
              title="No sales to report yet"
              description="Charts appear once you record sales. Nothing here is simulated — your real numbers will show."
            />
          ) : (
            <CardBody>
              <ul className="space-y-2.5">
                {report.perDay.map(([day, revenue]) => {
                  const max = Math.max(...report.perDay.map(([, r]) => r))
                  return (
                    <li key={day}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="text-slate-600">
                          {new Date(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                        </span>
                        <span className="font-medium tabular-nums text-slate-900">{money(revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-accent-500 transition-all"
                          style={{ width: `${max ? (revenue / max) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader title="Top products" subtitle="Best sellers in the selected period" />
          {empty ? (
            <EmptyState
              icon={BarChart3}
              title="No best sellers yet"
              description="After a few sales, your most popular products will be ranked here."
            />
          ) : (
            <CardBody>
              <ol className="list-inside list-decimal space-y-2 text-sm">
                {report.topProducts.map(([name, qty]) => (
                  <li key={name} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-slate-800">{name}</span>
                    <span className="shrink-0 font-medium tabular-nums text-slate-900">{qty} sold</span>
                  </li>
                ))}
              </ol>
            </CardBody>
          )}
        </Card>
      </div>
    </div>
  )
}
