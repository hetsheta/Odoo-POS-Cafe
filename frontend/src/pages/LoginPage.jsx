import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { authApi } from '@/api'
import { useAuthStore } from '@/store/authStore'
import { Button, Input, Modal } from '@/components/ui'
import odooLogo from '@/assets/odoo-logo-current.png'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [showPwd, setShowPwd] = useState(false)
  const [showResetPwd, setShowResetPwd] = useState(false)
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [resetStep, setResetStep] = useState(1)
  const [otpExpiresIn, setOtpExpiresIn] = useState(0)
  const [resetError, setResetError] = useState('')
  const [resetForm, setResetForm] = useState({
    email: '',
    otp: '',
    new_password: '',
    confirm_password: '',
  })

  useEffect(() => {
    if (!showResetPwd || resetStep !== 2 || otpExpiresIn <= 0) return

    const timer = window.setInterval(() => {
      setOtpExpiresIn((current) => {
        if (current <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return current - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [otpExpiresIn, resetStep, showResetPwd])

  const resetPasswordsMatch = useMemo(
    () => !resetForm.confirm_password || resetForm.new_password === resetForm.confirm_password,
    [resetForm.confirm_password, resetForm.new_password]
  )

  const { mutate, isPending } = useMutation({
    mutationFn: authApi.login,
    onSuccess: ({ access_token, user }) => {
      setErrors({})
      setAuth(access_token, user)
      toast.success(`Welcome back, ${user.name}!`)
      navigate('/pos')
    },
    onError: (errorMessage) => {
      const message = errorMessage || 'Unable to sign in'
      if (message === 'Incorrect password') {
        setErrors({ password: message })
      } else if (message === 'Email not found') {
        setErrors({ email: message })
      } else {
        setErrors({ form: message })
      }
      toast.error(message)
    },
  })

  const { mutate: requestOtp, isPending: isOtpPending } = useMutation({
    mutationFn: authApi.requestResetOtp,
    onSuccess: ({ expires_in_seconds }) => {
      setResetStep(2)
      setOtpExpiresIn(expires_in_seconds || 600)
      setResetError('')
      toast.success('OTP sent to your email.')
    },
    onError: (errorMessage) => {
      const message = errorMessage || 'Unable to request OTP'
      setResetError(message)
      toast.error(message)
    },
  })

  const { mutate: resetWithOtp, isPending: isResetPending } = useMutation({
    mutationFn: authApi.resetWithOtp,
    onSuccess: () => {
      setResetError('')
      setShowResetPwd(false)
      setForm((current) => ({ ...current, email: resetForm.email, password: '' }))
      setResetStep(1)
      setOtpExpiresIn(0)
      setResetForm({ email: '', otp: '', new_password: '', confirm_password: '' })
      toast.success('Password updated. You can sign in now.')
    },
    onError: (errorMessage) => {
      const message = errorMessage || 'Unable to reset password'
      setResetError(message)
      toast.error(message)
    },
  })

  const updateForm = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value })
    if (errors[key] || errors.form) {
      setErrors((current) => ({ ...current, [key]: undefined, form: undefined }))
    }
  }

  const updateResetForm = (key) => (e) => {
    setResetForm({ ...resetForm, [key]: e.target.value })
    if (resetError) setResetError('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setErrors({})
    mutate(form)
  }

  const handleRequestOtp = (e) => {
    e.preventDefault()
    setResetError('')
    requestOtp({ email: resetForm.email })
  }

  const handleResetSubmit = (e) => {
    e.preventDefault()
    if (!resetPasswordsMatch) {
      setResetError('Passwords do not match')
      return
    }

    setResetError('')
    resetWithOtp({
      email: resetForm.email,
      otp: resetForm.otp,
      new_password: resetForm.new_password,
    })
  }

  const openResetModal = () => {
    setShowResetPwd(true)
    setResetStep(1)
    setOtpExpiresIn(0)
    setResetError('')
    setResetForm({
      email: form.email,
      otp: '',
      new_password: '',
      confirm_password: '',
    })
  }

  const formatOtpTime = (totalSeconds) => {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
    const seconds = (totalSeconds % 60).toString().padStart(2, '0')
    return `${minutes}:${seconds}`
  }

  return (
    <>
      <div className="flex min-h-screen">
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gray-900 p-12 text-white">
          <div className="flex items-center gap-3">
            <img src={odooLogo} alt="Odoo Cafe logo" className="h-16 w-auto flex-shrink-0" />
            <span className="pt-1 text-xl font-semibold leading-none">Odoo Cafe</span>
          </div>
          <div>
            <blockquote className="text-2xl font-light leading-snug text-gray-200">
              "A great POS system is the backbone of every successful restaurant."
            </blockquote>
            <p className="mt-4 text-sm text-gray-500">Restaurant Point of Sale • Kitchen Display • Analytics</p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            {[['Fast', 'Billing'], ['Real-time', 'Kitchen'], ['Smart', 'Reports']].map(([title, subtitle]) => (
              <div key={title} className="rounded-xl bg-white/5 p-4">
                <p className="text-sm font-medium text-white">{title}</p>
                <p className="text-xs text-gray-500">{subtitle}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12">
          <div className="w-full max-w-sm">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <img src={odooLogo} alt="Odoo Cafe logo" className="h-14 w-auto flex-shrink-0" />
              <span className="pt-1 text-xl font-semibold leading-none text-gray-900">Odoo Cafe</span>
            </div>

            <h1 className="text-2xl font-semibold text-gray-900">Sign in</h1>
            <p className="mt-1 text-sm text-gray-400">Enter your credentials to access the POS</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <Input
                label="Email address"
                type="email"
                placeholder="you@cafe.com"
                value={form.email}
                onChange={updateForm('email')}
                error={errors.email}
                required
              />

              <div className="space-y-1">
                <label className="block text-xs font-medium text-gray-600">Password</label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={updateForm('password')}
                    required
                    className={`input-base pr-10 ${errors.password ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
              </div>

              {errors.form && <p className="text-xs text-red-500">{errors.form}</p>}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={openResetModal}
                  className="text-sm font-medium text-brand-400 hover:text-brand-600"
                >
                  Forgot password?
                </button>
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

      <Modal open={showResetPwd} onClose={() => setShowResetPwd(false)} title="Reset password with OTP">
        {resetStep === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="Account email"
              type="email"
              placeholder="you@cafe.com"
              value={resetForm.email}
              onChange={updateResetForm('email')}
              required
            />
            {resetError && <p className="text-xs text-red-500">{resetError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setShowResetPwd(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" loading={isOtpPending} className="justify-center">
                Send OTP
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-amber-800">Email OTP sent</p>
                <span className="text-xs font-medium text-amber-700">
                  {otpExpiresIn > 0 ? `Expires in ${formatOtpTime(otpExpiresIn)}` : 'OTP expired'}
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-700">
                Enter the OTP sent to <span className="font-medium">{resetForm.email}</span>.
              </p>
            </div>

            <Input
              label="OTP"
              type="text"
              placeholder="Enter 6-digit OTP"
              value={resetForm.otp}
              onChange={updateResetForm('otp')}
              minLength={6}
              maxLength={6}
              required
            />
            <Input
              label="New password"
              type="password"
              placeholder="Minimum 6 characters"
              value={resetForm.new_password}
              onChange={updateResetForm('new_password')}
              minLength={6}
              required
            />
            <Input
              label="Confirm new password"
              type="password"
              placeholder="Re-enter new password"
              value={resetForm.confirm_password}
              onChange={updateResetForm('confirm_password')}
              minLength={6}
              error={!resetPasswordsMatch ? 'Passwords do not match' : undefined}
              required
            />
            {resetError && <p className="text-xs text-red-500">{resetError}</p>}

            <div className="flex justify-between gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setResetStep(1)}>
                Back
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="default"
                  onClick={() => requestOtp({ email: resetForm.email })}
                  loading={isOtpPending}
                  className="justify-center"
                >
                  Resend OTP
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  loading={isResetPending}
                  className="justify-center"
                  disabled={otpExpiresIn === 0}
                >
                  Update password
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
