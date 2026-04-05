import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'

import { settingsApi } from '@/api'
import { Button, Input, PageHeader, Spinner, Textarea } from '@/components/ui'

export default function StoreSettingsPage() {
  const qc = useQueryClient()
  const [form, setForm] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['store-settings'],
    queryFn: settingsApi.get,
  })

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const save = useMutation({
    mutationFn: () => settingsApi.update(form),
    onSuccess: () => {
      toast.success('Store settings saved')
      qc.invalidateQueries(['store-settings'])
      qc.invalidateQueries(['store-settings-public'])
    },
    onError: (error) => toast.error(error || 'Failed to save store settings'),
  })

  if (isLoading || !form) {
    return <div className="flex flex-1 items-center justify-center"><Spinner size={24} /></div>
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <PageHeader title="Store Settings" subtitle="Customize public branding for self-order and displays" />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="card max-w-3xl p-6">
          <div className="grid gap-4">
            <Input label="Store name" value={form.store_name} onChange={(event) => setForm({ ...form, store_name: event.target.value })} />
            <Textarea label="Welcome message" rows={3} value={form.welcome_message} onChange={(event) => setForm({ ...form, welcome_message: event.target.value })} />
            <Input label="Primary note" value={form.primary_note || ''} onChange={(event) => setForm({ ...form, primary_note: event.target.value })} />
            <Input label="Footer text" value={form.footer_text} onChange={(event) => setForm({ ...form, footer_text: event.target.value })} />
          </div>
          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={() => save.mutate()} loading={save.isPending}>
              Save settings
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
