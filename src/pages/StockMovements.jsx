import { useEffect, useMemo, useState } from 'react'
import { History, PackageMinus, PackagePlus, Wrench } from 'lucide-react'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import DataTable from '../components/ui/DataTable'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import { Input, Select } from '../components/ui/FormFields'
import SearchInput, { FilterSelect } from '../components/ui/SearchInput'
import { useToast } from '../components/ui/toastContext'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'

const typeMeta = {
  initial: { label: 'Initial stock', tone: 'info' },
  stock_in: { label: 'Stock received', tone: 'success' },
  sale: { label: 'Sale', tone: 'neutral' },
  correction: { label: 'Correction', tone: 'warning' },
}

const emptyCorrection = { productId: '', countedQty: '', reason: '' }

export default function StockMovements() {
  const toast = useToast()
  const [movements, setMovements] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')

  const [correctOpen, setCorrectOpen] = useState(false)
  const [form, setForm] = useState(emptyCorrection)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setLoadError(false)
    const [movRes, prodRes] = await Promise.all([
      supabase
        .from('stock_movements')
        .select('id, product_id, change_type, quantity_change, reason, created_at, products (name)')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('products')
        .select('id, name, stock_quantity')
        .eq('is_active', true)
        .order('name', { ascending: true }),
    ])

    if (movRes.error || prodRes.error) {
      setLoadError(true)
      setLoading(false)
      return
    }
    setMovements(movRes.data || [])
    setProducts(prodRes.data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const filtered = useMemo(() => {
    return movements.filter((m) => {
      const matchesSearch = m.products?.name?.toLowerCase().includes(search.toLowerCase())
      const matchesType = type === 'all' || m.change_type === type
      return matchesSearch && matchesType
    })
  }, [movements, search, type])

  const handleCorrect = async (e) => {
    e.preventDefault()
    setFormError('')

    const qty = Number(form.countedQty)
    if (!form.productId) {
      setFormError('Please choose a product.')
      return
    }
    if (!Number.isInteger(qty) || qty < 0) {
      setFormError('Enter a whole number of units counted (0 or more).')
      return
    }
    if (!form.reason.trim()) {
      setFormError('A reason is required for every correction.')
      return
    }

    setSaving(true)
    const { error } = await supabase.rpc('correct_stock', {
      p_product_id: form.productId,
      p_counted_quantity: qty,
      p_reason: form.reason.trim(),
    })
    setSaving(false)

    if (error) {
      setFormError(friendlyAuthError(error))
      return
    }

    setCorrectOpen(false)
    setForm(emptyCorrection)
    toast.success('Correction recorded', 'The stock level and history have been updated.')
    loadData()
  }

  const columns = [
    {
      key: 'created_at',
      header: 'Date & time',
      render: (row) => new Date(row.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
    },
    {
      key: 'product',
      header: 'Product',
      render: (row) => row.products?.name || '—',
    },
    {
      key: 'change_type',
      header: 'Type',
      render: (row) => {
        const meta = typeMeta[row.change_type] || { label: row.change_type, tone: 'neutral' }
        return <Badge tone={meta.tone}>{meta.label}</Badge>
      },
    },
    {
      key: 'quantity_change',
      header: 'Change',
      className: 'text-right tabular-nums',
      render: (row) => (
        <span className={row.quantity_change > 0 ? 'font-medium text-emerald-700' : 'font-medium text-red-700'}>
          {row.quantity_change > 0 ? `+${row.quantity_change}` : row.quantity_change}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (row) => row.reason || <span className="text-slate-400">—</span>,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by product name…"
            className="sm:max-w-xs"
          />
          <FilterSelect
            label="Filter by movement type"
            value={type}
            onChange={setType}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'initial', label: 'Initial stock' },
              { value: 'stock_in', label: 'Stock received' },
              { value: 'sale', label: 'Sale' },
              { value: 'correction', label: 'Correction' },
            ]}
          />
        </div>
        <Button onClick={() => { setForm(emptyCorrection); setFormError(''); setCorrectOpen(true) }}>
          <Wrench className="h-4 w-4" />
          Correct stock
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Movement history"
          subtitle="Every stock change with the type, quantity and reason"
        />
        <CardBody className="p-0">
          {loadError ? (
            <ErrorState
              title="Could not load history"
              description="Check your connection and try again."
              onRetry={loadData}
            />
          ) : (
            <DataTable
              columns={columns}
              rows={filtered}
              rowKey={(row) => row.id}
              loading={loading}
              emptyState={
                <EmptyState
                  icon={History}
                  title={search || type !== 'all' ? 'No matching movements' : 'No stock movements yet'}
                  description={
                    search || type !== 'all'
                      ? 'Try a different search or filter.'
                      : 'When you add products, receive stock, record sales or make corrections, each change is logged here permanently.'
                  }
                />
              }
            />
          )}
        </CardBody>
      </Card>

      <Modal open={correctOpen} onClose={() => setCorrectOpen(false)} title="Correct stock">
        {products.length === 0 ? (
          <EmptyState
            icon={PackageMinus}
            title="Nothing to correct yet"
            description="Add products first — corrections compare a physical count against recorded stock."
          />
        ) : (
          <form onSubmit={handleCorrect} className="space-y-4" noValidate>
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {formError}
              </div>
            )}
            <Select
              label="Product"
              value={form.productId}
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value)
                setForm({ ...form, productId: e.target.value, countedQty: p ? String(p.stock_quantity) : '' })
              }}
            >
              <option value="" disabled>Choose a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — recorded: {p.stock_quantity}
                </option>
              ))}
            </Select>
            <Input
              label="Counted quantity (physical stock)"
              type="number"
              min="0"
              step="1"
              hint="whole units"
              value={form.countedQty}
              onChange={(e) => setForm({ ...form, countedQty: e.target.value })}
            />
            <Input
              label="Reason"
              placeholder="e.g. Damaged items, miscount, theft"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" type="button" onClick={() => setCorrectOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>
                <PackagePlus className="h-4 w-4" />
                Record correction
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
