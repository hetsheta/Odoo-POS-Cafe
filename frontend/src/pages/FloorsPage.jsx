import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { floorsApi, selfOrderApi } from '@/api'
import { Button, Modal, Input, Toggle, PageHeader, Empty, Spinner } from '@/components/ui'
import {
  Plus,
  Trash2,
  Layers,
  Users,
  QrCode,
  Copy,
  ExternalLink,
  Pencil,
  SquareStack,
  Download,
  Printer,
  CheckSquare,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { cn, statusColor } from '@/utils'

const EMPTY_TABLE_FORM = { table_number: '', seats: 4, is_active: true }

export default function FloorsPage() {
  const qc = useQueryClient()
  const [floorModal, setFloorModal] = useState(false)
  const [editingFloor, setEditingFloor] = useState(null)
  const [tableModal, setTableModal] = useState(null)
  const [qrModal, setQrModal] = useState(null)
  const [floorName, setFloorName] = useState('')
  const [tableForm, setTableForm] = useState(EMPTY_TABLE_FORM)
  const [selectedTableIds, setSelectedTableIds] = useState([])

  const { data: floors = [], isLoading } = useQuery({ queryKey: ['floors'], queryFn: floorsApi.list })

  const selectedCount = selectedTableIds.length
  const allTableIds = useMemo(() => floors.flatMap((floor) => floor.tables?.map((table) => table.id) || []), [floors])

  const createFloor = useMutation({
    mutationFn: (data) => floorsApi.create(data),
    onSuccess: () => {
      toast.success('Floor created')
      qc.invalidateQueries(['floors'])
      closeFloorModal()
    },
    onError: (e) => toast.error(e),
  })

  const updateFloor = useMutation({
    mutationFn: ({ id, data }) => floorsApi.update(id, data),
    onSuccess: () => {
      toast.success('Floor updated')
      qc.invalidateQueries(['floors'])
      closeFloorModal()
    },
    onError: (e) => toast.error(e),
  })

  const duplicateFloor = useMutation({
    mutationFn: floorsApi.duplicate,
    onSuccess: () => {
      toast.success('Floor duplicated')
      qc.invalidateQueries(['floors'])
    },
    onError: (e) => toast.error(e || 'Failed to duplicate floor'),
  })

  const deleteFloor = useMutation({
    mutationFn: floorsApi.remove,
    onSuccess: () => {
      toast.success('Floor deleted')
      qc.invalidateQueries(['floors'])
      setSelectedTableIds((current) => current.filter((id) => allTableIds.includes(id)))
    },
    onError: (e) => toast.error(e),
  })

  const addTable = useMutation({
    mutationFn: ({ floorId, data }) => floorsApi.addTable(floorId, data),
    onSuccess: () => {
      toast.success('Table added')
      qc.invalidateQueries(['floors'])
      setTableModal(null)
      setTableForm(EMPTY_TABLE_FORM)
    },
    onError: (e) => toast.error(e),
  })

  const bulkStatus = useMutation({
    mutationFn: (status) => floorsApi.bulkStatus({ table_ids: selectedTableIds, status }),
    onSuccess: (_, status) => {
      toast.success(`Marked ${selectedTableIds.length} tables as ${status}`)
      qc.invalidateQueries(['floors'])
      setSelectedTableIds([])
    },
    onError: (e) => toast.error(e || 'Failed to update tables'),
  })

  const deleteTable = useMutation({
    mutationFn: floorsApi.deleteTable,
    onSuccess: (_, tableId) => {
      toast.success('Table removed')
      qc.invalidateQueries(['floors'])
      setSelectedTableIds((current) => current.filter((id) => id !== tableId))
    },
    onError: (e) => toast.error(e),
  })

  const createQr = useMutation({
    mutationFn: async (table) => {
      const token = await selfOrderApi.createToken({ table_id: table.id })
      const qr = await selfOrderApi.getQr(token.id)
      return { ...qr, table }
    },
    onSuccess: (data) => {
      setQrModal(data)
      toast.success('Self-order QR ready')
    },
    onError: (e) => toast.error(e || 'Failed to generate QR'),
  })

  const openCreateFloor = () => {
    setEditingFloor(null)
    setFloorName('')
    setFloorModal(true)
  }

  const openEditFloor = (floor) => {
    setEditingFloor(floor)
    setFloorName(floor.name)
    setFloorModal(true)
  }

  const closeFloorModal = () => {
    setFloorModal(false)
    setEditingFloor(null)
    setFloorName('')
  }

  const toggleTableSelection = (tableId) => {
    setSelectedTableIds((current) => (
      current.includes(tableId) ? current.filter((id) => id !== tableId) : [...current, tableId]
    ))
  }

  const downloadQr = () => {
    if (!qrModal) return
    const link = document.createElement('a')
    link.href = qrModal.qr_base64
    link.download = `${qrModal.table.table_number}-self-order-qr.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    toast.success('QR downloaded')
  }

  const printQr = () => {
    if (!qrModal) return
    const printWindow = window.open('', '_blank', 'width=640,height=720')
    if (!printWindow) {
      toast.error('Unable to open print window')
      return
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>${qrModal.table.table_number} QR</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 32px; text-align: center; }
            img { width: 320px; height: 320px; object-fit: contain; }
            .url { margin-top: 16px; font-size: 12px; word-break: break-all; color: #555; }
          </style>
        </head>
        <body>
          <h2>${qrModal.table.table_number} Self-Order QR</h2>
          <img src="${qrModal.qr_base64}" alt="QR" />
          <div class="url">${qrModal.order_url}</div>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader
        title="Floors & Tables"
        subtitle="Manage your restaurant layout, self-order QR access, and table status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selectedCount > 0 && (
              <>
                <Button variant="default" size="sm" onClick={() => bulkStatus.mutate('free')} loading={bulkStatus.isPending}>
                  <CheckSquare size={14} /> Mark free
                </Button>
                <Button variant="default" size="sm" onClick={() => bulkStatus.mutate('reserved')} loading={bulkStatus.isPending}>
                  <CheckSquare size={14} /> Mark reserved
                </Button>
              </>
            )}
            <Button variant="primary" size="sm" onClick={openCreateFloor}>
              <Plus size={14} /> Add floor
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {selectedCount > 0 && (
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">
            {selectedCount} table{selectedCount > 1 ? 's' : ''} selected for bulk actions.
          </div>
        )}

        {isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner size={24} /></div>
        ) : floors.length === 0 ? (
          <Empty
            icon={Layers}
            title="No floors yet"
            description="Create your first floor to start managing tables."
            action={<Button variant="primary" size="sm" onClick={openCreateFloor}><Plus size={13} /> Add floor</Button>}
          />
        ) : (
          floors.map((floor) => (
            <div key={floor.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <Layers size={15} className="text-brand-400" />
                  <span className="text-sm font-semibold text-gray-800">{floor.name}</span>
                  <span className="badge bg-gray-100 text-gray-500">{floor.tables?.length || 0} tables</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="xs" variant="default" onClick={() => openEditFloor(floor)}>
                    <Pencil size={12} /> Edit
                  </Button>
                  <Button size="xs" variant="default" onClick={() => duplicateFloor.mutate(floor.id)} loading={duplicateFloor.isPending}>
                    <SquareStack size={12} /> Duplicate
                  </Button>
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
                  <p className="py-4 text-center text-xs text-gray-400">No tables yet — add one above</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
                    {floor.tables.map((table) => {
                      const selected = selectedTableIds.includes(table.id)
                      return (
                        <div
                          key={table.id}
                          onClick={() => toggleTableSelection(table.id)}
                          className={cn(
                            'group relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-3 transition-all',
                            statusColor(table.status) + ' border-current/20',
                            selected && 'ring-2 ring-brand-400 ring-offset-2'
                          )}
                        >
                          <span className="text-base font-semibold">{table.table_number}</span>
                          <div className="mt-0.5 flex items-center gap-0.5 text-[10px]">
                            <Users size={9} /> {table.seats}
                          </div>
                          <span className={cn('badge mt-1 text-[9px]', statusColor(table.status))}>{table.status}</span>
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              if (confirm('Remove this table?')) deleteTable.mutate(table.id)
                            }}
                            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-50 text-red-400 opacity-0 transition-opacity hover:bg-red-100 group-hover:opacity-100"
                          >
                            <Trash2 size={10} />
                          </button>
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              createQr.mutate(table)
                            }}
                            className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-50 text-blue-500 opacity-0 transition-opacity hover:bg-blue-100 group-hover:opacity-100"
                            title="Generate self-order QR"
                          >
                            <QrCode size={10} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={floorModal} onClose={closeFloorModal} title={editingFloor ? 'Edit floor' : 'Add new floor'}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (editingFloor) {
              updateFloor.mutate({ id: editingFloor.id, data: { name: floorName } })
              return
            }
            createFloor.mutate({ name: floorName })
          }}
          className="space-y-4"
        >
          <Input label="Floor name" placeholder="e.g. Ground Floor" value={floorName} onChange={(e) => setFloorName(e.target.value)} required />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={closeFloorModal}>Cancel</Button>
            <Button variant="primary" type="submit" loading={createFloor.isPending || updateFloor.isPending}>
              {editingFloor ? 'Save floor' : 'Create floor'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!tableModal} onClose={() => setTableModal(null)} title="Add table">
        <form onSubmit={(e) => { e.preventDefault(); addTable.mutate({ floorId: tableModal, data: tableForm }) }} className="space-y-4">
          <Input label="Table number / name" placeholder="e.g. T1 or Table 1" value={tableForm.table_number} onChange={(e) => setTableForm({ ...tableForm, table_number: e.target.value })} required />
          <Input label="Seats" type="number" min="1" max="20" value={tableForm.seats} onChange={(e) => setTableForm({ ...tableForm, seats: parseInt(e.target.value, 10) || 1 })} />
          <Toggle label="Active" checked={tableForm.is_active} onChange={(v) => setTableForm({ ...tableForm, is_active: v })} />
          <div className="flex justify-end gap-3">
            <Button variant="default" type="button" onClick={() => setTableModal(null)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={addTable.isPending}>Add table</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!qrModal} onClose={() => setQrModal(null)} title={qrModal?.table ? `${qrModal.table.table_number} self-order QR` : 'Self-order QR'}>
        {qrModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 text-center">
              <img src={qrModal.qr_base64} alt="Self-order QR" className="mx-auto h-52 w-52 rounded-xl bg-white p-3 shadow-sm" />
              <p className="mt-3 text-sm font-medium text-gray-800">Scan to open the table menu</p>
              <p className="mt-1 text-xs text-gray-400">Customers can place orders directly from their phone.</p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-3">
              <p className="mb-2 text-xs font-medium text-gray-500">Public order link</p>
              <p className="break-all text-xs text-gray-700">{qrModal.order_url}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                variant="default"
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(qrModal.order_url)
                  toast.success('Link copied')
                }}
              >
                <Copy size={13} /> Copy link
              </Button>
              <Button variant="default" type="button" onClick={downloadQr}>
                <Download size={13} /> Download QR
              </Button>
              <Button variant="default" type="button" onClick={printQr}>
                <Printer size={13} /> Print
              </Button>
              <Button variant="primary" type="button" onClick={() => window.open(qrModal.order_url, '_blank')}>
                <ExternalLink size={13} /> Open menu
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
