import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { floorsApi } from '@/api'
import { Button, Modal, Input, Toggle, PageHeader, Empty, Spinner } from '@/components/ui'
import { Plus, Trash2, Layers, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { cn, statusColor } from '@/utils'

export default function FloorsPage() {
  const qc = useQueryClient()
  const [floorModal, setFloorModal] = useState(false)
  const [tableModal, setTableModal] = useState(null) // floor id
  const [floorName, setFloorName] = useState('')
  const [tableForm, setTableForm] = useState({ table_number: '', seats: 4, is_active: true })

  const { data: floors = [], isLoading } = useQuery({ queryKey: ['floors'], queryFn: floorsApi.list })

  const createFloor = useMutation({
    mutationFn: (data) => floorsApi.create(data),
    onSuccess: () => { toast.success('Floor created'); qc.invalidateQueries(['floors']); setFloorModal(false); setFloorName('') },
    onError: (e) => toast.error(e),
  })

  const deleteFloor = useMutation({
    mutationFn: floorsApi.remove,
    onSuccess: () => { toast.success('Floor deleted'); qc.invalidateQueries(['floors']) },
    onError: (e) => toast.error(e),
  })

  const addTable = useMutation({
    mutationFn: ({ floorId, data }) => floorsApi.addTable(floorId, data),
    onSuccess: () => { toast.success('Table added'); qc.invalidateQueries(['floors']); setTableModal(null); setTableForm({ table_number: '', seats: 4, is_active: true }) },
    onError: (e) => toast.error(e),
  })

  const deleteTable = useMutation({
    mutationFn: floorsApi.deleteTable,
    onSuccess: () => { toast.success('Table removed'); qc.invalidateQueries(['floors']) },
    onError: (e) => toast.error(e),
  })

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Floors & Tables"
        subtitle="Manage your restaurant layout"
        actions={
          <Button variant="primary" size="sm" onClick={() => setFloorModal(true)}>
            <Plus size={14} /> Add floor
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
        ) : floors.length === 0 ? (
          <Empty icon={Layers} title="No floors yet" description="Create your first floor to start managing tables." action={<Button variant="primary" size="sm" onClick={() => setFloorModal(true)}><Plus size={13} /> Add floor</Button>} />
        ) : (
          floors.map((floor) => (
            <div key={floor.id} className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <Layers size={15} className="text-brand-400" />
                  <span className="text-sm font-semibold text-gray-800">{floor.name}</span>
                  <span className="badge bg-gray-100 text-gray-500">{floor.tables?.length || 0} tables</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="xs" variant="default" onClick={() => setTableModal(floor.id)}>
                    <Plus size={12} /> Add table
                  </Button>
                  <Button size="xs" variant="danger" onClick={() => { if (confirm('Delete this floor and all its tables?')) deleteFloor.mutate(floor.id) }}>
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
              <div className="p-5">
                {!floor.tables?.length ? (
                  <p className="text-center text-xs text-gray-400 py-4">No tables — add one above</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
                    {floor.tables.map((table) => (
                      <div key={table.id} className={cn('group relative flex flex-col items-center justify-center rounded-xl border-2 p-3 aspect-square', statusColor(table.status) + ' border-current/20')}>
                        <span className="text-base font-semibold">{table.table_number}</span>
                        <div className="flex items-center gap-0.5 mt-0.5 text-[10px]">
                          <Users size={9} /> {table.seats}
                        </div>
                        <span className={cn('badge mt-1 text-[9px]', statusColor(table.status))}>{table.status}</span>
                        <button
                          onClick={() => { if (confirm('Remove this table?')) deleteTable.mutate(table.id) }}
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-50 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-100"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add floor modal */}
      <Modal open={floorModal} onClose={() => setFloorModal(false)} title="Add new floor">
        <form onSubmit={(e) => { e.preventDefault(); createFloor.mutate({ name: floorName }) }} className="space-y-4">
          <Input label="Floor name" placeholder="e.g. Ground Floor" value={floorName} onChange={(e) => setFloorName(e.target.value)} required />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setFloorModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={createFloor.isPending}>Create floor</Button>
          </div>
        </form>
      </Modal>

      {/* Add table modal */}
      <Modal open={!!tableModal} onClose={() => setTableModal(null)} title="Add table">
        <form onSubmit={(e) => { e.preventDefault(); addTable.mutate({ floorId: tableModal, data: tableForm }) }} className="space-y-4">
          <Input label="Table number / name" placeholder="e.g. T1 or Table 1" value={tableForm.table_number} onChange={(e) => setTableForm({ ...tableForm, table_number: e.target.value })} required />
          <Input label="Seats" type="number" min="1" max="20" value={tableForm.seats} onChange={(e) => setTableForm({ ...tableForm, seats: parseInt(e.target.value) })} />
          <Toggle label="Active" checked={tableForm.is_active} onChange={(v) => setTableForm({ ...tableForm, is_active: v })} />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setTableModal(null)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={addTable.isPending}>Add table</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
