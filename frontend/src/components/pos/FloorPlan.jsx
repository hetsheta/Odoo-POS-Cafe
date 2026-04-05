import { cn, statusColor } from '@/utils'

const STATUS_LABEL = { free: 'Free', occupied: 'Occupied', reserved: 'Reserved' }

const SEAT_LAYOUTS = {
  1: [{ x: 0, y: -36 }],
  2: [{ x: -38, y: 0 }, { x: 38, y: 0 }],
  3: [{ x: 0, y: -38 }, { x: -36, y: 10 }, { x: 36, y: 10 }],
  4: [{ x: 0, y: -42 }, { x: 42, y: 0 }, { x: 0, y: 42 }, { x: -42, y: 0 }],
  5: [{ x: -24, y: -28 }, { x: 24, y: -28 }, { x: 36, y: 8 }, { x: 0, y: 36 }, { x: -36, y: 8 }],
  6: [{ x: -24, y: -30 }, { x: 24, y: -30 }, { x: 38, y: 0 }, { x: 24, y: 30 }, { x: -24, y: 30 }, { x: -38, y: 0 }],
  7: [{ x: 0, y: -38 }, { x: 26, y: -24 }, { x: 38, y: 0 }, { x: 26, y: 24 }, { x: 0, y: 38 }, { x: -26, y: 24 }, { x: -38, y: 0 }],
  8: [{ x: -20, y: -34 }, { x: 20, y: -34 }, { x: 38, y: -12 }, { x: 38, y: 12 }, { x: 20, y: 34 }, { x: -20, y: 34 }, { x: -38, y: 12 }, { x: -38, y: -12 }],
}

function getSeatLayout(seats) {
  return SEAT_LAYOUTS[seats] || SEAT_LAYOUTS[8]
}

function TableIllustration({ seats, status, selected }) {
  const seatLayout = getSeatLayout(seats)

  const tableTone = selected
    ? 'border-brand-300 bg-brand-100'
    : status === 'occupied'
    ? 'border-orange-300 bg-orange-100'
    : status === 'reserved'
    ? 'border-purple-300 bg-purple-100'
    : 'border-gray-300 bg-gray-100'

  const chairTone = selected
    ? 'bg-brand-200'
    : status === 'occupied'
    ? 'bg-orange-200'
    : status === 'reserved'
    ? 'bg-purple-200'
    : 'bg-gray-200'

  const isLargeTable = seats >= 6

  return (
    <div className="relative mx-auto h-24 w-24">
      {seatLayout.map((seat, index) => (
        <span
          key={index}
          className={cn('absolute left-1/2 top-1/2 h-3.5 w-3.5 rounded-md shadow-sm', chairTone)}
          style={{ transform: `translate(calc(-50% + ${seat.x}px), calc(-50% + ${seat.y}px))` }}
        />
      ))}

      <div
        className={cn(
          'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 shadow-sm',
          isLargeTable ? 'h-[40px] w-[58px] rounded-[0.9rem]' : 'h-[48px] w-[48px] rounded-[1rem]',
          tableTone
        )}
      />
      <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-sm" />
    </div>
  )
}

export function TableCard({ table, selected, onClick }) {
  const isOccupied = table.status === 'occupied'
  const isReserved = table.status === 'reserved'

  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex aspect-square flex-col rounded-2xl border-2 p-4 transition-all duration-150 hover:shadow-md',
        selected
          ? 'border-brand-400 bg-brand-50 shadow-md shadow-brand-400/10'
          : isOccupied
          ? 'border-orange-200 bg-orange-50 hover:border-orange-400'
          : isReserved
          ? 'border-purple-200 bg-purple-50 hover:border-purple-400'
          : 'border-gray-200 bg-white hover:border-brand-300'
      )}
    >
      <div className="flex h-[96px] items-center justify-center">
        <TableIllustration seats={table.seats} status={table.status} selected={selected} />
      </div>

      <div className="mt-2 flex flex-col items-center">
        <span className={cn(
          'text-lg font-semibold',
          selected ? 'text-brand-600' : isOccupied ? 'text-orange-700' : 'text-gray-800'
        )}>
          {table.table_number}
        </span>

        <div className="mt-1 text-xs text-gray-400">
          {table.seats} {table.seats === 1 ? 'seat' : 'seats'}
        </div>

        <span className={cn('badge mt-2 text-[10px]', statusColor(table.status))}>
          {STATUS_LABEL[table.status] || table.status}
        </span>
      </div>

      {selected && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-400 text-[8px] font-bold text-white">
          ✓
        </span>
      )}
    </button>
  )
}

export function FloorTabs({ floors, activeFloor, onChange }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto">
      {floors.map((floor) => (
        <button
          key={floor.id}
          onClick={() => onChange(floor.id)}
          className={cn(
            'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
            activeFloor === floor.id
              ? 'bg-brand-400 text-white'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          )}
        >
          {floor.name}
          <span className="ml-1.5 text-[10px] opacity-70">({floor.tables?.length || 0})</span>
        </button>
      ))}
    </div>
  )
}
