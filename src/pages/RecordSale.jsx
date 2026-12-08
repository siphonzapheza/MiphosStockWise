import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, ShoppingCart, Trash2, TriangleAlert } from 'lucide-react'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Button from '../components/ui/Button'
import SearchInput from '../components/ui/SearchInput'
import Badge from '../components/ui/Badge'
import { useToast } from '../components/ui/toastContext'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'
import { zar } from '../lib/format'

function money(value) {
  return zar(value)
}

export default function RecordSale() {
  const toast = useToast()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
  const [completing, setCompleting] = useState(false)

  const loadProducts = async () => {
    setLoading(true)
    setLoadError(false)
    const { data, error } = await supabase
      .from('products')
      .select('id, name, selling_price, stock_quantity, low_stock_threshold')
      .eq('is_active', true)
      .order('name', { ascending: true })
    if (error) {
      setLoadError(true)
      setLoading(false)
      return
    }
    setProducts(data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadProducts()
  }, [])

  const filtered = useMemo(
    () => products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())),
    [products, search]
  )

  const cartById = useMemo(() => new Map(cart.map((c) => [c.id, c])), [cart])
  const total = cart.reduce((sum, item) => sum + item.selling_price * item.quantity, 0)

  const inCart = (id) => cartById.has(id)

  const addToCart = (p) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === p.id)
      if (existing) {
        if (existing.quantity >= p.stock_quantity) {
          toast.warning('Not enough stock', `Only ${p.stock_quantity} unit(s) of ${p.name} left.`)
          return prev
        }
        return prev.map((c) => (c.id === p.id ? { ...c, quantity: c.quantity + 1 } : c))
      }
      if (p.stock_quantity < 1) {
        toast.warning('Out of stock', `${p.name} has no stock left.`)
        return prev
      }
      return [...prev, { id: p.id, name: p.name, selling_price: Number(p.selling_price), quantity: 1, max: p.stock_quantity }]
    })
  }

  const changeQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.id !== id) return c
          const next = c.quantity + delta
          if (next > c.max) {
            toast.warning('Not enough stock', `Only ${c.max} unit(s) of ${c.name} available.`)
            return c
          }
          return { ...c, quantity: next }
        })
        .filter((c) => c.quantity > 0)
    )
  }

  const handleComplete = async () => {
    if (cart.length === 0) return
    setCompleting(true)
    const items = cart.map((c) => ({ productId: c.id, quantity: c.quantity }))
    const { error } = await supabase.rpc('record_sale', { items })
    setCompleting(false)

    if (error) {
      toast.error('Sale not completed', friendlyAuthError(error))
      return
    }

    toast.success('Sale recorded', `${money(total)} total. Stock has been updated automatically.`)
    setCart([])
    loadProducts()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader
          title="1. Choose products"
          subtitle="Tap a product to add it to the sale"
        />
        <CardBody className="space-y-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search products…" />
          {loadError ? (
            <ErrorState
              title="Could not load products"
              description="Check your connection and try again."
              onRetry={loadProducts}
            />
          ) : loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading products…</p>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title={search ? 'No matching products' : 'No products to sell yet'}
              description={
                search
                  ? 'Try a different search term.'
                  : 'Add products on the Products page first. Once your catalogue has items, you can build a sale here.'
              }
            />
          ) : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filtered.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={p.stock_quantity < 1 || inCart(p.id) && cartById.get(p.id).quantity >= p.stock_quantity}
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-primary-300 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-medium text-slate-900">{p.name}</span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                        {money(p.selling_price)}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      {p.stock_quantity <= p.low_stock_threshold && (
                        <Badge tone={p.stock_quantity === 0 ? 'danger' : 'warning'}>
                          {p.stock_quantity === 0 ? 'Out of stock' : 'Low stock'}
                        </Badge>
                      )}
                      <span className="text-xs text-slate-500">{p.stock_quantity} in stock</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card className="h-fit lg:col-span-2">
        <CardHeader title="2. Confirm the sale" subtitle="Running total updates as you add items" />
        <CardBody>
          {cart.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No items in this sale yet. Products you add appear here with their quantities.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cart.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-800">{item.name}</span>
                    <span className="block text-xs text-slate-500">{money(item.selling_price)} each</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => changeQty(item.id, -1)} aria-label={`Decrease quantity of ${item.name}`}>
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-8 text-center tabular-nums">{item.quantity}</span>
                    <Button size="sm" variant="ghost" onClick={() => changeQty(item.id, 1)} aria-label={`Increase quantity of ${item.name}`}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setCart(cart.filter((c) => c.id !== item.id))}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-sm font-medium text-slate-600">Total</span>
            <span className="text-2xl font-semibold tabular-nums text-slate-900">{money(total)}</span>
          </div>
          <Button size="lg" className="mt-4 w-full" disabled={cart.length === 0} loading={completing} onClick={handleComplete}>
            <ShoppingCart className="h-4 w-4" />
            Complete sale
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
            <TriangleAlert className="h-3.5 w-3.5" />
            Stock is reduced automatically when you complete the sale.
          </p>
        </CardBody>
      </Card>
    </div>
  )
}
