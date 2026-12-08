import { useEffect, useMemo, useState } from 'react'
import { Boxes, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import DataTable from '../components/ui/DataTable'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal, { ConfirmDialog } from '../components/ui/Modal'
import { Input, Select } from '../components/ui/FormFields'
import SearchInput, { FilterSelect } from '../components/ui/SearchInput'
import { useToast } from '../components/ui/toastContext'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthProvider'
import { friendlyAuthError } from '../lib/errors'
import { zar } from '../lib/format'

const CATEGORIES = [
  'General',
  'Groceries',
  'Drinks',
  'Household',
  'Personal care',
  'Stationery',
  'Other',
]

const emptyForm = {
  name: '',
  category: 'General',
  costPrice: '',
  sellingPrice: '',
  startingStock: '0',
  lowStockThreshold: '5',
}

function money(value) {
  return zar(value)
}

export default function Products() {
  const toast = useToast()
  const { profile } = useAuth()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')

  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [restockOpen, setRestockOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [restockQty, setRestockQty] = useState('')
  const [sort, setSort] = useState({ key: null, asc: true })

  const loadProducts = async () => {
    setLoading(true)
    setLoadError(false)
    const { data, error } = await supabase
      .from('products')
      .select('id, name, category, cost_price, selling_price, stock_quantity, low_stock_threshold, is_active')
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

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase())
      const matchesCategory = category === 'all' || p.category === category
      return matchesSearch && matchesCategory
    })
    if (sort.key) {
      list.sort((a, b) => {
        const av = a[sort.key]
        const bv = b[sort.key]
        if (typeof av === 'number' && typeof bv === 'number') {
          return sort.asc ? av - bv : bv - av
        }
        return sort.asc
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av))
      })
    }
    return list
  }, [products, search, category, sort])

  const usedCategories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))],
    [products]
  )

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Please enter a product name.'
    if (form.costPrice === '' || Number(form.costPrice) < 0) next.costPrice = 'Enter a valid cost price.'
    if (form.sellingPrice === '' || Number(form.sellingPrice) < 0) next.sellingPrice = 'Enter a valid selling price.'
    if (Number(form.startingStock) < 0 || !Number.isInteger(Number(form.startingStock)))
      next.startingStock = 'Starting stock must be a whole number (0 or more).'
    if (form.lowStockThreshold === '' || Number(form.lowStockThreshold) < 0 || !Number.isInteger(Number(form.lowStockThreshold)))
      next.lowStockThreshold = 'Alert level must be a whole number (0 or more).'
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSaving(true)

    // Create the product, then log its starting stock as a movement.
    const { data, error } = await supabase
      .from('products')
      .insert({
        business_id: profile.business_id,
        name: form.name.trim(),
        category: form.category,
        cost_price: Number(form.costPrice),
        selling_price: Number(form.sellingPrice),
        stock_quantity: Number(form.startingStock),
        low_stock_threshold: Number(form.lowStockThreshold),
      })
      .select('id')
      .single()

    if (error) {
      setSaving(false)
      toast.error('Could not add product', friendlyAuthError(error))
      return
    }

    const { error: stockError } = await supabase.rpc('initial_stock', {
      p_product_id: data.id,
      p_quantity: Number(form.startingStock),
    })
    setSaving(false)

    if (stockError) {
      toast.warning('Product added, but starting stock was not logged', friendlyAuthError(stockError))
    } else {
      toast.success('Product added', `${form.name.trim()} is now in your catalogue.`)
    }

    setAddOpen(false)
    setForm(emptyForm)
    loadProducts()
  }

  const handleEdit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSaving(true)
    const { error } = await supabase
      .from('products')
      .update({
        name: form.name.trim(),
        category: form.category,
        cost_price: Number(form.costPrice),
        selling_price: Number(form.sellingPrice),
        low_stock_threshold: Number(form.lowStockThreshold),
      })
      .eq('id', selected.id)
    setSaving(false)
    if (error) {
      toast.error('Could not save changes', friendlyAuthError(error))
      return
    }
    setEditOpen(false)
    toast.success('Product updated', 'Your changes have been saved.')
    loadProducts()
  }

  const handleRestock = async (e) => {
    e.preventDefault()
    const qty = Number(restockQty)
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.warning('Invalid quantity', 'Enter a whole number greater than zero.')
      return
    }
    setSaving(true)
    const { error } = await supabase.rpc('receive_stock', {
      p_product_id: selected.id,
      p_quantity: qty,
    })
    setSaving(false)
    if (error) {
      toast.error('Could not record delivery', friendlyAuthError(error))
      return
    }
    setRestockOpen(false)
    setRestockQty('')
    toast.success('Stock received', `${qty} unit${qty > 1 ? 's' : ''} added to ${selected.name}.`)
    loadProducts()
  }

  const handleDelete = async () => {
    setSaving(true)
    const { error } = await supabase.from('products').delete().eq('id', selected.id)
    setSaving(false)
    if (error) {
      setDeleteOpen(false)
      toast.error('Could not delete product', friendlyAuthError(error))
      return
    }
    setDeleteOpen(false)
    toast.success('Product deleted', `${selected.name} has been removed from your catalogue.`)
    loadProducts()
  }

  const openEdit = (p) => {
    setSelected(p)
    setForm({
      name: p.name,
      category: p.category || 'General',
      costPrice: String(p.cost_price),
      sellingPrice: String(p.selling_price),
      startingStock: String(p.stock_quantity),
      lowStockThreshold: String(p.low_stock_threshold),
    })
    setEditOpen(true)
  }

  const columns = [
    {
      key: 'name',
      header: 'Product',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          {row.category && <p className="text-xs text-slate-500">{row.category}</p>}
        </div>
      ),
    },
    {
      key: 'cost_price',
      header: 'Cost price',
      sortable: true,
      className: 'text-right tabular-nums',
      render: (row) => money(row.cost_price),
    },
    {
      key: 'selling_price',
      header: 'Selling price',
      sortable: true,
      className: 'text-right tabular-nums',
      render: (row) => money(row.selling_price),
    },
    {
      key: 'stock_quantity',
      header: 'Stock',
      sortable: true,
      className: 'text-right tabular-nums',
      render: (row) => (
        <span className={row.stock_quantity <= row.low_stock_threshold ? 'font-semibold text-amber-700' : ''}>
          {row.stock_quantity}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        !row.is_active ? (
          <Badge tone="neutral">Inactive</Badge>
        ) : row.stock_quantity === 0 ? (
          <Badge tone="danger">Out of stock</Badge>
        ) : row.stock_quantity <= row.low_stock_threshold ? (
          <Badge tone="warning">Low stock</Badge>
        ) : (
          <Badge tone="success">In stock</Badge>
        ),
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setSelected(row); setRestockQty(''); setRestockOpen(true) }} title="Record a delivery">
            <PackagePlus className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => openEdit(row)} title="Edit product">
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => { setSelected(row); setDeleteOpen(true) }} title="Delete product">
            <Trash2 className="h-4 w-4 text-red-500" />
          </Button>
        </div>
      ),
    },
  ]

  const productFormFields = (includeStock) => (
    <>
      <Input
        label="Product name"
        placeholder="e.g. Rice 5kg bag"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        error={formErrors.name}
      />
      <Select
        label="Category"
        value={form.category}
        onChange={(e) => setForm({ ...form, category: e.target.value })}
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Cost price"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={form.costPrice}
          onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
          error={formErrors.costPrice}
        />
        <Input
          label="Selling price"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={form.sellingPrice}
          onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
          error={formErrors.sellingPrice}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {includeStock && (
          <Input
            label="Starting stock"
            type="number"
            min="0"
            step="1"
            placeholder="0"
            hint="whole units"
            value={form.startingStock}
            onChange={(e) => setForm({ ...form, startingStock: e.target.value })}
            error={formErrors.startingStock}
          />
        )}
        <Input
          label="Low-stock alert level"
          type="number"
          min="0"
          step="1"
          placeholder="e.g. 5"
          value={form.lowStockThreshold}
          onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
          error={formErrors.lowStockThreshold}
        />
      </div>
    </>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search products by name…"
            className="sm:max-w-xs"
          />
          <FilterSelect
            label="Filter by category"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All categories' },
              ...usedCategories.map((c) => ({ value: c, label: c })),
            ]}
          />
        </div>
        <Button onClick={() => { setForm(emptyForm); setFormErrors({}); setAddOpen(true) }}>
          <Plus className="h-4 w-4" />
          Add product
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Your products"
          subtitle={loading ? 'Loading…' : `${filtered.length} product${filtered.length === 1 ? '' : 's'}`}
        />
        <CardBody className="p-0">
          {loadError ? (
            <ErrorState
              title="Could not load products"
              description="Check your connection and try again."
              onRetry={loadProducts}
            />
          ) : (
            <DataTable
              columns={columns}
              rows={filtered}
              rowKey={(row) => row.id}
              loading={loading}
              sort={sort}
              onSortChange={setSort}
              emptyState={
                search || category !== 'all' ? (
                  <EmptyState
                    icon={Boxes}
                    title="No matching products"
                    description="Try a different search term or category."
                  />
                ) : (
                  <EmptyState
                    icon={Boxes}
                    title="No products yet"
                    description="Add your first product with its name, prices and starting stock. This is where your catalogue lives."
                    action={
                      <Button onClick={() => setAddOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Add your first product
                      </Button>
                    }
                  />
                )
              }
            />
          )}
        </CardBody>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add product">
        <form onSubmit={handleAdd} className="space-y-4" noValidate>
          {productFormFields(true)}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Add product</Button>
          </div>
        </form>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit product">
        <form onSubmit={handleEdit} className="space-y-4" noValidate>
          {productFormFields(false)}
          <p className="text-xs text-slate-400">Stock is changed through deliveries and corrections, not by editing the product.</p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>Save changes</Button>
          </div>
        </form>
      </Modal>

      <Modal open={restockOpen} onClose={() => setRestockOpen(false)} title={`Record delivery — ${selected?.name || ''}`}>
        <form onSubmit={handleRestock} className="space-y-4" noValidate>
          <Input
            label="Quantity received"
            type="number"
            min="1"
            step="1"
            placeholder="e.g. 20"
            hint="whole units"
            value={restockQty}
            onChange={(e) => setRestockQty(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setRestockOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              <PackagePlus className="h-4 w-4" />
              Record delivery
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete product"
        message={`Delete "${selected?.name}"? This removes it from your catalogue. Past sales and stock history are kept.`}
        confirmLabel="Delete"
        danger
        busy={saving}
      />
    </div>
  )
}
