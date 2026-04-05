import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Plus, Pencil, Trash2, Package, Shapes, ToggleLeft, ToggleRight } from 'lucide-react'
import toast from 'react-hot-toast'

import { productsApi } from '@/api'
import { Button, Modal, Input, Select, Textarea, PageHeader, Empty, Spinner, Badge } from '@/components/ui'
import { cn } from '@/utils'

const EMPTY_PRODUCT = {
  name: '',
  category_id: '',
  image_url: '',
  price: '',
  unit: 'pcs',
  tax_percent: 0,
  description: '',
  variants: [],
}

const EMPTY_VARIANT = {
  attribute: '',
  value: '',
  extra_price: 0,
}

const EMPTY_CATEGORY = {
  name: '',
  send_to_kitchen: true,
}

const CAT_EMOJIS = { Food: '🍽️', Beverages: '☕', Desserts: '🍰', Starters: '🥗' }

const normalizeCategoryId = (value) => (value == null || value === '' ? null : Number(value))

export default function ProductsPage() {
  const qc = useQueryClient()
  const fileInputRef = useRef(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_PRODUCT)
  const [activeCat, setActiveCat] = useState('all')
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY)
  const [showUnavailable, setShowUnavailable] = useState(false)

  const { data: products = [], isLoading } = useQuery({ queryKey: ['products-all'], queryFn: () => productsApi.list(true) })
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: productsApi.listCategories })

  const upsert = useMutation({
    mutationFn: (data) => (editing ? productsApi.update(editing.id, data) : productsApi.create(data)),
    onSuccess: () => {
      toast.success(editing ? 'Product updated' : 'Product created')
      qc.invalidateQueries(['products-all'])
      qc.invalidateQueries(['products'])
      closeModal()
    },
    onError: (e) => toast.error(e || 'Failed to save product'),
  })

  const createCategory = useMutation({
    mutationFn: productsApi.createCategory,
    onSuccess: (category) => {
      toast.success('Category created')
      qc.invalidateQueries(['categories'])
      setCategoryModalOpen(false)
      setCategoryForm(EMPTY_CATEGORY)
      setForm((current) => ({ ...current, category_id: category.id }))
    },
    onError: (e) => toast.error(e || 'Failed to create category'),
  })

  const remove = useMutation({
    mutationFn: productsApi.remove,
    onSuccess: () => {
      toast.success('Product removed')
      qc.invalidateQueries(['products-all'])
      qc.invalidateQueries(['products'])
    },
    onError: (e) => toast.error(e),
  })

  const toggleAvailability = useMutation({
    mutationFn: ({ id, isActive }) => productsApi.toggleAvailability(id, isActive),
    onSuccess: (_, { isActive }) => {
      toast.success(isActive ? 'Product marked available' : 'Product marked unavailable')
      qc.invalidateQueries(['products-all'])
      qc.invalidateQueries(['products'])
    },
    onError: (e) => toast.error(e || 'Failed to update availability'),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_PRODUCT)
    setModalOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      name: product.name,
      category_id: product.category_id ?? '',
      image_url: product.image_url || '',
      price: product.price,
      unit: product.unit,
      tax_percent: product.tax_percent,
      description: product.description || '',
      variants: product.variants || [],
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditing(null)
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const updateVariant = (index, key, value) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) => (
        variantIndex === index ? { ...variant, [key]: key === 'extra_price' ? Number(value) : value } : variant
      )),
    }))
  }

  const addVariant = () => {
    setForm((current) => ({
      ...current,
      variants: [...current.variants, { ...EMPTY_VARIANT }],
    }))
  }

  const removeVariant = (index) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter((_, variantIndex) => variantIndex !== index),
    }))
  }

  const loadImageFile = (file) => {
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setForm((current) => ({ ...current, image_url: String(reader.result || '') }))
      toast.success('Image added')
    }
    reader.onerror = () => toast.error('Failed to process image file')
    reader.readAsDataURL(file)
  }

  const handleImagePaste = async (event) => {
    const imageItem = Array.from(event.clipboardData?.items || []).find((item) => item.type.startsWith('image/'))
    if (!imageItem) {
      toast.error('Copy an image first, then paste it here')
      return
    }

    event.preventDefault()
    const file = imageItem.getAsFile()
    if (!file) {
      toast.error('Could not read the pasted image')
      return
    }

    loadImageFile(file)
  }

  const handleFileChange = (event) => {
    loadImageFile(event.target.files?.[0])
    event.target.value = ''
  }

  const visibleProducts = showUnavailable ? products : products.filter((product) => product.is_active)
  const filtered = activeCat === 'all'
    ? visibleProducts
    : visibleProducts.filter((product) => normalizeCategoryId(product.category_id) === activeCat)

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Products"
        subtitle={`${visibleProducts.length} products across ${categories.length} categories`}
        actions={
          <div className="flex gap-2">
            <Button variant="default" size="sm" onClick={() => setShowUnavailable((current) => !current)}>
              {showUnavailable ? 'Hide unavailable' : 'Show unavailable'}
            </Button>
            <Button variant="default" size="sm" onClick={() => setCategoryModalOpen(true)}>
              <Plus size={14} /> Add category
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus size={14} /> Add product
            </Button>
          </div>
        }
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex gap-2 overflow-x-auto border-b border-gray-100 bg-white px-6 py-3">
          <button
            onClick={() => setActiveCat('all')}
            className={cn(
              'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
              activeCat === 'all' ? 'bg-brand-400 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            )}
          >
            All ({visibleProducts.length})
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setActiveCat(category.id)}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                activeCat === category.id ? 'bg-brand-400 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              )}
            >
              {CAT_EMOJIS[category.name] || '📦'} {category.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
          ) : filtered.length === 0 ? (
            <Empty
              icon={Package}
              title="No products"
              description="Add your first product to get started."
              action={<Button variant="primary" size="sm" onClick={openCreate}><Plus size={13} /> Add product</Button>}
            />
          ) : (
            <div className="space-y-2">
              {filtered.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  categories={categories}
                  onEdit={() => openEdit(product)}
                  onToggleAvailability={() => toggleAvailability.mutate({ id: product.id, isActive: !product.is_active })}
                  onDelete={() => {
                    if (confirm('Delete this product?')) remove.mutate(product.id)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit product' : 'New product'} size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            upsert.mutate({
              ...form,
              price: parseFloat(form.price),
              tax_percent: parseFloat(form.tax_percent),
              category_id: normalizeCategoryId(form.category_id),
              image_url: form.image_url || null,
              variants: form.variants
                .filter((variant) => variant.attribute?.trim() && variant.value?.trim())
                .map((variant) => ({
                  attribute: variant.attribute.trim(),
                  value: variant.value.trim(),
                  extra_price: Number(variant.extra_price) || 0,
                })),
            })
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Input label="Product name" placeholder="e.g. Margherita Pizza" value={form.name} onChange={set('name')} required />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-gray-600">Category</label>
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(true)}
                  className="text-[11px] font-medium text-brand-400 hover:text-brand-600"
                >
                  Add category
                </button>
              </div>
              <select className="input-base" value={form.category_id} onChange={set('category_id')}>
                <option value="">No category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </div>

            <Select label="Unit" value={form.unit} onChange={set('unit')}>
              {['pcs', 'plate', 'bowl', 'glass', 'bottle', 'kg', 'g'].map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </Select>

            <div className="col-span-2 space-y-2">
              <label className="block text-xs font-medium text-gray-600">Paste image</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <div
                onPaste={handleImagePaste}
                className="flex min-h-32 cursor-text items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-4 text-center outline-none transition-colors focus:border-brand-400"
                tabIndex={0}
              >
                <div>
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-500">
                    <ImagePlus size={18} />
                  </div>
                  <p className="text-sm font-medium text-gray-700">Click here and paste the image</p>
                  <p className="mt-1 text-xs text-gray-400">Use `Ctrl + V` after copying an image or upload a file</p>
                  <div className="mt-3">
                    <Button variant="default" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                      Upload image file
                    </Button>
                  </div>
                </div>
              </div>
              {form.image_url && (
                <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50 p-2">
                  <div className="mx-auto aspect-square w-full max-w-56 overflow-hidden rounded-lg bg-white">
                    <img src={form.image_url} alt="Product preview" className="h-full w-full object-cover" />
                  </div>
                  <div className="mt-2 flex justify-end">
                    <Button variant="default" size="sm" type="button" onClick={() => setForm({ ...form, image_url: '' })}>
                      Remove image
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Input label="Price (₹)" type="number" step="0.01" min="0" placeholder="0.00" value={form.price} onChange={set('price')} required />
            <Input label="Tax (%)" type="number" step="0.1" min="0" max="100" placeholder="0" value={form.tax_percent} onChange={set('tax_percent')} />
            <div className="col-span-2">
              <Textarea label="Description (optional)" placeholder="Short description..." value={form.description} onChange={set('description')} rows={2} />
            </div>
            <div className="col-span-2 rounded-2xl border border-gray-100 bg-gray-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-800">Variants</p>
                  <p className="text-xs text-gray-400">Add sizes, flavors, or custom options with extra pricing.</p>
                </div>
                <Button variant="default" size="sm" type="button" onClick={addVariant}>
                  <Plus size={13} /> Add variant
                </Button>
              </div>

              {form.variants.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-white px-4 py-5 text-center text-sm text-gray-400">
                  No variants added yet.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {form.variants.map((variant, index) => (
                    <div key={`${variant.attribute}-${variant.value}-${index}`} className="rounded-xl border border-gray-200 bg-white p-3">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_180px_auto]">
                        <Input
                          label="Attribute"
                          placeholder="Size"
                          value={variant.attribute}
                          onChange={(event) => updateVariant(index, 'attribute', event.target.value)}
                        />
                        <Input
                          label="Value"
                          placeholder="Large"
                          value={variant.value}
                          onChange={(event) => updateVariant(index, 'value', event.target.value)}
                        />
                        <Input
                          label="Extra price (₹)"
                          type="number"
                          step="0.01"
                          value={variant.extra_price}
                          onChange={(event) => updateVariant(index, 'extra_price', event.target.value)}
                        />
                        <div className="flex items-end">
                          <Button variant="danger" size="sm" type="button" onClick={() => removeVariant(index)}>
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      <Modal open={categoryModalOpen} onClose={() => setCategoryModalOpen(false)} title="Add category">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createCategory.mutate(categoryForm)
          }}
          className="space-y-4"
        >
          <Input
            label="Category name"
            placeholder="e.g. Food"
            value={categoryForm.name}
            onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
            required
          />
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={categoryForm.send_to_kitchen}
              onChange={(e) => setCategoryForm({ ...categoryForm, send_to_kitchen: e.target.checked })}
            />
            Send products in this category to kitchen
          </label>
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={createCategory.isPending}>
              Create category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function ProductRow({ product, categories, onEdit, onDelete, onToggleAvailability }) {
  const categoryId = normalizeCategoryId(product.category_id)
  const category = categories.find((item) => item.id === categoryId)
  const emoji = CAT_EMOJIS[category?.name] || '📦'

  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-100 bg-white px-4 py-3 transition-all hover:border-gray-200">
      <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 text-xl">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          emoji
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-gray-800">{product.name}</p>
          <Badge variant={product.is_active ? 'success' : 'default'}>
            {product.is_active ? 'Available' : 'Unavailable'}
          </Badge>
          {product.variants?.length > 0 && (
            <Badge variant="default">{product.variants.length} variants</Badge>
          )}
        </div>
        <p className="text-xs text-gray-400">{category?.name || 'Uncategorized'} · {product.unit}</p>
        {product.variants?.length > 0 && (
          <p className="mt-1 truncate text-[11px] text-gray-400">
            {product.variants.map((variant) => `${variant.attribute}: ${variant.value}`).join(' · ')}
          </p>
        )}
      </div>
      <div className="mr-4 text-right">
        <p className="text-sm font-semibold text-brand-400">₹{product.price}</p>
        {product.tax_percent > 0 && <p className="text-[10px] text-gray-400">+{product.tax_percent}% GST</p>}
        {product.variants?.length > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-gray-400">
            <Shapes size={11} /> Variant pricing enabled
          </p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        <button onClick={onToggleAvailability} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600" title={product.is_active ? 'Mark unavailable' : 'Mark available'}>
          {product.is_active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
        </button>
        <button onClick={onEdit} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"><Pencil size={14} /></button>
        <button onClick={onDelete} className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"><Trash2 size={14} /></button>
      </div>
    </div>
  )
}
