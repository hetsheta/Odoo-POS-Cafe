import { useState } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/utils'

const DEFAULT_EMOJI = { Food: '🍽️', Beverages: '☕', Desserts: '🍰', Starters: '🥗' }

export function ProductGrid({ products = [], categories = [], onAdd }) {
  const [activeCat, setActiveCat] = useState('All')
  const [search, setSearch] = useState('')

  const filtered = products.filter((p) => {
    const matchCat = activeCat === 'All' || p.category_id === activeCat
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Search + categories */}
      <div className="border-b border-gray-100 bg-white px-4 py-3 space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input-base pl-8 text-sm"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {['All', ...categories.map((c) => c.name)].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCat(cat === 'All' ? 'All' : categories.find(c => c.name === cat)?.id || cat)}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                (activeCat === 'All' && cat === 'All') || activeCat === categories.find(c => c.name === cat)?.id
                  ? 'bg-brand-400 text-white'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product cards */}
      <div className="flex-1 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-sm text-gray-400">
            No products found
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} onAdd={onAdd} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ProductCard({ product, onAdd }) {
  const catName = product.category?.name || 'Food'
  const emoji = DEFAULT_EMOJI[catName] || '📦'
  const hasTax = product.tax_percent > 0
  const hasVariants = product.variants?.length > 0

  return (
    <button
      onClick={() => onAdd(product)}
      className="group relative flex flex-col rounded-xl border border-gray-200 bg-white p-3 text-left transition-all duration-150 hover:border-brand-300 hover:shadow-sm active:scale-[0.98]"
    >
      {/* Emoji */}
      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-2xl group-hover:bg-brand-50">
        {emoji}
      </div>

      {/* Name */}
      <p className="text-xs font-medium leading-tight text-gray-800 line-clamp-2">{product.name}</p>

      {/* Meta */}
      <div className="mt-auto pt-2">
        <p className="text-sm font-semibold text-brand-400">₹{product.price}</p>
        <div className="flex items-center gap-1 mt-0.5">
          {hasTax && (
            <span className="text-[9px] text-gray-400">+{product.tax_percent}% GST</span>
          )}
          {hasVariants && (
            <span className="text-[9px] text-brand-400">variants</span>
          )}
        </div>
      </div>

      {/* Hover add indicator */}
      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-400 text-white opacity-0 transition-opacity group-hover:opacity-100 text-xs">
        +
      </span>
    </button>
  )
}
