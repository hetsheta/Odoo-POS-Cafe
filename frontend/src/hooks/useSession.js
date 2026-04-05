import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { sessionsApi } from '@/api'
import { useSessionStore } from '@/store/sessionStore'
import toast from 'react-hot-toast'

export function useSession() {
  const qc = useQueryClient()
  const { session, setSession, clearSession } = useSessionStore()

  const { isLoading } = useQuery({
    queryKey: ['session-current'],
    queryFn: async () => {
      try {
        const s = await sessionsApi.current()
        setSession(s)
        return s
      } catch { return null }
    },
    enabled: !session,
  })

  const openMutation = useMutation({
    mutationFn: sessionsApi.open,
    onSuccess: (s) => { setSession(s); toast.success('Session opened'); qc.invalidateQueries(['session-current']) },
    onError: (e) => toast.error(e),
  })

  const closeMutation = useMutation({
    mutationFn: (id) => sessionsApi.close(id),
    onSuccess: () => { clearSession(); toast.success('Session closed'); qc.invalidateQueries(['session-current']) },
    onError: (e) => toast.error(e),
  })

  return {
    session,
    isLoading,
    openSession:  openMutation.mutate,
    closeSession: (id) => closeMutation.mutate(id),
    isOpening: openMutation.isPending,
    isClosing: closeMutation.isPending,
  }
}
