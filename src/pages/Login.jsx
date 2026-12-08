import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/layout/AuthLayout'
import Button from '../components/ui/Button'
import { Input } from '../components/ui/FormFields'
import Alert from '../components/ui/Alert'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'
import { useAuth } from '../lib/AuthProvider'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, profile, loading: authLoading, authError } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [formError, setFormError] = useState('')
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!authLoading && user && profile) {
      const from = location.state?.from?.pathname
      navigate(from || '/dashboard', { replace: true })
    }
  }, [authLoading, user, profile, location.state, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    setServerError('')

    if (!form.email.trim()) return setFormError('Please enter your email address.')
    if (!form.password) return setFormError('Please enter your password.')

    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    })
    setLoading(false)

    if (error) {
      setServerError(friendlyAuthError(error))
      return
    }

    const from = location.state?.from?.pathname
    navigate(from || '/dashboard', { replace: true })
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to manage your business.">
{(serverError || authError) && (
        <div className="mb-4">
          <Alert type="error" title="Sign-in failed">{serverError || authError}</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={formError && !form.email.trim() ? formError : ''}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={formError && form.email.trim() && !form.password ? formError : ''}
        />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>
      <div className="mt-4 text-center">
        <Link
          to="/reset-password"
          className="text-sm font-medium text-primary-700 hover:text-primary-800"
        >
          Forgot your password?
        </Link>
      </div>
      <p className="mt-4 text-center text-sm text-slate-600">
        New to StockWise?{' '}
        <Link to="/register" className="font-medium text-primary-700 hover:text-primary-800">
          Create your business account
        </Link>
      </p>
    </AuthLayout>
  )
}
