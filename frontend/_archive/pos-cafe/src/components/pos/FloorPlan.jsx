import { cn, statusColor } from '@/utils'
import { Users } from 'lucide-react'

const STATUS_LABEL = { free: 'Free', occupied: 'Occupied', reserved: 'Reserved' }

export function TableCard({ table, selected, onClick }) {
  const isOccupied = table.status === 'occupied'
  const isReserved = table.status === 'reserved'

  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex flex-col items-center justify-center rounded-2xl border-2 p-4 transition-all duration-150 hover:shadow-md aspect-square',
        selected
          ? 'border-brand-400 bg-brand-50 shadow-md shadow-brand-400/10'
          : isOccupied
          ? 'border-orange-200 bg-orange-50 hover:border-orange-400'
          : isReserved
          ? 'border-purple-200 bg-purple-50 hover:border-purple-400'
          : 'border-gray-200 bg-white hover:border-brand-300'
      )}
    >
      {/* Table number */}
      <span className={cn(
        'text-xl font-semibold',
        selected ? 'text-brand-600' : isOccupied ? 'text-orange-700' : 'text-gray-800'
      )}>
        {table.table_number}
      </span>

      {/* Seats */}
      <div className="mt-1 flex items-center gap-1 text-xs text-gray-400">
        <Users size={11} />
        <span>{table.seats}</span>
      </div>

      {/* Status badge */}
      <span className={cn('badge mt-2 text-[10px]', statusColor(table.status))}>
        {STATUS_LABEL[table.status] || table.status}
      </span>

      {/* Selected indicator */}
      {selected && (
        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-400">
          <span className="text-[8px] font-bold text-white">✓</span>
        </span>
      )}
    </button>
  )
}

export function FloorTabs({ floors, activeFloor, onChange }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto">
      {floors.map((f) => (
        <button
          key={f.id}
          onClick={() => onChange(f.id)}
          className={cn(
            'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
            activeFloor === f.id
              ? 'bg-brand-400 text-white'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          )}
        >
          {f.name}
          <span className="ml-1.5 text-[10px] opacity-70">({f.tables?.length || 0})</span>
        </button>
      ))}
    </div>
  )
}
