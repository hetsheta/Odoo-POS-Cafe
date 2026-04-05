import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Eye, EyeOff } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { authApi } from '@/api'
import { useAuthStore } from '@/store/authStore'
import { Button, Input } from '@/components/ui'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [showPwd, setShowPwd] = useState(false)
  const [form, setForm] = useState({ email: '', password: '' })

  const { mutate, isPending } = useMutation({
    mutationFn: authApi.login,
    onSuccess: ({ access_token, user }) => {
      setAuth(access_token, user)
      toast.success(`Welcome back, ${user.name}!`)
      navigate('/pos')
    },
    onError: (e) => toast.error(e || 'Invalid credentials'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    mutate(form)
  }

  return (
    <div className="flex min-h-screen">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gray-900 p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-400">
            <ShoppingCart size={18} strokeWidth={2.5} />
          </div>
          <span className="text-lg font-semibold">POS Cafe</span>
        </div>
        <div>
          <blockquote className="text-2xl font-light leading-snug text-gray-200">
            "A great POS system is the backbone of every successful restaurant."
          </blockquote>
          <p className="mt-4 text-sm text-gray-500">Restaurant Point of Sale · Kitchen Display · Analytics</p>
        </div>
        <div className="grid grid-cols-3 gap-4 text-center">
          {[['Fast', 'Billing'], ['Real-time', 'Kitchen'], ['Smart', 'Reports']].map(([a, b]) => (
            <div key={a} className="rounded-xl bg-white/5 p-4">
              <p className="text-sm font-medium text-white">{a}</p>
              <p className="text-xs text-gray-500">{b}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-400">
              <ShoppingCart size={16} strokeWidth={2.5} className="text-white" />
            </div>
            <span className="text-lg font-semibold text-gray-900">POS Cafe</span>
          </div>

          <h1 className="text-2xl font-semibold text-gray-900">Sign in</h1>
          <p className="mt-1 text-sm text-gray-400">Enter your credentials to access the POS</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <Input
              label="Email address"
              type="email"
              placeholder="you@cafe.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-600">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  className="input-base pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <Button variant="primary" size="lg" className="w-full justify-center" loading={isPending} type="submit">
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-400">
            No account?{' '}
            <Link to="/signup" className="font-medium text-brand-400 hover:text-brand-600">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
