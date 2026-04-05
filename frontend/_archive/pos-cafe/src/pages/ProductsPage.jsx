import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { productsApi } from '@/api'
import { Button, Modal, Input, Select, Textarea, Toggle, PageHeader, Empty, Spinner, Badge } from '@/components/ui'
import { Plus, Pencil, Trash2, Package } from 'lucide-react'
import toast from 'react-hot-toast'
import { cn } from '@/utils'

const EMPTY_PRODUCT = {
  name: '', category_id: '', price: '', unit: 'pcs',
  tax_percent: 0, description: '', variants: [],
}
const CAT_EMOJIS = { Food: '🍽️', Beverages: '☕', Desserts: '🍰', Starters: '🥗' }

export default function ProductsPage() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_PRODUCT)
  const [activeCat, setActiveCat] = useState('all')

  const { data: products = [], isLoading } = useQuery({ queryKey: ['products-all'], queryFn: productsApi.list })
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: productsApi.listCategories })

  const upsert = useMutation({
    mutationFn: (data) => editing ? productsApi.update(editing.id, data) : productsApi.create(data),
    onSuccess: () => {
      toast.success(editing ? 'Product updated' : 'Product created')
      qc.invalidateQueries(['products-all'])
      qc.invalidateQueries(['products'])
      closeModal()
    },
    onError: (e) => toast.error(e || 'Failed to save product'),
  })

  const remove = useMutation({
    mutationFn: productsApi.remove,
    onSuccess: () => { toast.success('Product removed'); qc.invalidateQueries(['products-all']); qc.invalidateQueries(['products']) },
    onError: (e) => toast.error(e),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY_PRODUCT); setModalOpen(true) }
  const openEdit = (p) => {
    setEditing(p)
    setForm({ name: p.name, category_id: p.category_id || '', price: p.price, unit: p.unit, tax_percent: p.tax_percent, description: p.description || '', variants: p.variants || [] })
    setModalOpen(true)
  }
  const closeModal = () => { setModalOpen(false); setEditing(null) }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const filtered = activeCat === 'all' ? products : products.filter((p) => p.category_id === activeCat)

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Products"
        subtitle={`${products.length} products across ${categories.length} categories`}
        actions={
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus size={14} /> Add product
          </Button>
        }
      />

      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Category filter */}
        <div className="flex gap-2 overflow-x-auto border-b border-gray-100 bg-white px-6 py-3">
          <button
            onClick={() => setActiveCat('all')}
            className={cn('whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all', activeCat === 'all' ? 'bg-brand-400 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200')}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={cn('whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all', activeCat === cat.id ? 'bg-brand-400 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200')}
            >
              {CAT_EMOJIS[cat.name] || '📦'} {cat.name}
            </button>
          ))}
        </div>

        {/* Product list */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
          ) : filtered.length === 0 ? (
            <Empty icon={Package} title="No products" description="Add your first product to get started." action={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={13} /> Add product</Button>} />
          ) : (
            <div className="space-y-2">
              {filtered.map((p) => <ProductRow key={p.id} product={p} categories={categories} onEdit={() => openEdit(p)} onDelete={() => { if (confirm('Delete this product?')) remove.mutate(p.id) }} />)}
            </div>
          )}
        </div>
      </div>

      {/* Create/edit modal */}
      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit product' : 'New product'} size="lg">
        <form onSubmit={(e) => { e.preventDefault(); upsert.mutate({ ...form, price: parseFloat(form.price), tax_percent: parseFloat(form.tax_percent), category_id: form.category_id || null }) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Input label="Product name" placeholder="e.g. Margherita Pizza" value={form.name} onChange={set('name')} required />
            </div>
            <Select label="Category" value={form.category_id} onChange={set('category_id')}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Unit" value={form.unit} onChange={set('unit')}>
              {['pcs', 'plate', 'bowl', 'glass', 'bottle', 'kg', 'g'].map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
            <Input label="Price (₹)" type="number" step="0.01" min="0" placeholder="0.00" value={form.price} onChange={set('price')} required />
            <Input label="Tax (%)" type="number" step="0.1" min="0" max="100" placeholder="0" value={form.tax_percent} onChange={set('tax_percent')} />
            <div className="col-span-2">
              <Textarea label="Description (optional)" placeholder="Short description…" value={form.description} onChange={set('description')} rows={2} />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="default" type="button" onClick={closeModal}>Cancel</Button>
            <Button variant="primary" type="submit" loading={upsert.isPending}>
              {editing ? 'Save changes' : 'Create product'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function ProductRow({ product, categories, onEdit, onDelete }) {
  const cat = categories.find((c) => c.id === product.category_id)
  const emoji = CAT_EMOJIS[cat?.name] || '📦'
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-100 bg-white px-4 py-3 hover:border-gray-200 transition-all">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-xl flex-shrink-0">{emoji}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-gray-800 truncate">{product.name}</p>
          {product.variants?.length > 0 && (
            <Badge variant="default">{product.variants.length} variants</Badge>
          )}
        </div>
        <p className="text-xs text-gray-400">{cat?.name || 'Uncategorized'} · {product.unit}</p>
      </div>
      <div className="text-right mr-4">
        <p className="text-sm font-semibold text-brand-400">₹{product.price}</p>
        {product.tax_percent > 0 && <p className="text-[10px] text-gray-400">+{product.tax_percent}% GST</p>}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button onClick={onEdit} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"><Pencil size={14} /></button>
        <button onClick={onDelete} className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
      </div>
    </div>
  )
}
