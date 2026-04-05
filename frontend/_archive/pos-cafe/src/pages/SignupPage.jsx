import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { authApi } from '@/api'
import { useAuthStore } from '@/store/authStore'
import { Button, Input, Select } from '@/components/ui'

export default function SignupPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'cashier' })

  const { mutate, isPending } = useMutation({
    mutationFn: authApi.signup,
    onSuccess: ({ access_token, user }) => {
      setAuth(access_token, user)
      toast.success('Account created!')
      navigate('/pos')
    },
    onError: (e) => toast.error(e || 'Signup failed'),
  })

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-400">
            <ShoppingCart size={16} strokeWidth={2.5} className="text-white" />
          </div>
          <span className="text-lg font-semibold text-gray-900">POS Cafe</span>
        </div>

        <div className="card p-8">
          <h1 className="text-xl font-semibold text-gray-900">Create account</h1>
          <p className="mt-1 text-sm text-gray-400">Set up your POS staff account</p>

          <form
            onSubmit={(e) => { e.preventDefault(); mutate(form) }}
            className="mt-6 space-y-4"
          >
            <Input label="Full name" placeholder="John Doe" value={form.name} onChange={set('name')} required />
            <Input label="Email" type="email" placeholder="you@cafe.com" value={form.email} onChange={set('email')} required />
            <Input label="Password" type="password" placeholder="Min. 6 characters" value={form.password} onChange={set('password')} required minLength={6} />
            <Select label="Role" value={form.role} onChange={set('role')}>
              <option value="cashier">Cashier</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
              <option value="kitchen">Kitchen Staff</option>
            </Select>

            <Button variant="primary" size="lg" className="w-full justify-center" loading={isPending} type="submit">
              Create account
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-gray-400">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-400 hover:text-brand-600">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
