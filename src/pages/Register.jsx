import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/layout/AuthLayout'
import Button from '../components/ui/Button'
import { Input } from '../components/ui/FormFields'
import Alert from '../components/ui/Alert'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    setServerError('')

    const next = {}
    if (!form.fullName.trim()) next.fullName = 'Please enter your full name.'
    if (!form.email.trim()) next.email = 'Please enter an email address.'
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters.'
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match.'
    if (!form.businessName.trim()) next.businessName = 'Please enter your business name.'
    if (Object.keys(next).length > 0) {
      setErrors(next)
      return
    }

    setLoading(true)

    // 1. Create the auth account.
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
    })

    if (signUpError) {
      setLoading(false)
      setServerError(friendlyAuthError(signUpError))
      return
    }

    // Email confirmation is off: a session comes back immediately.
    let userId = data.user?.id

    if (!userId && data.session === null) {
      // Confirmation required by project settings — not the expected path, but handled.
      setLoading(false)
      setServerError('Account created! Please check your email to confirm your address, then sign in.')
      return
    }

    // 2. Create the business + owner profile in one secure database call.
    //    The owner role is assigned by the database function, never by the form.
    const { error: bizError } = await supabase.rpc('create_business_for_owner', {
      p_business_name: form.businessName.trim(),
      p_full_name: form.fullName.trim(),
    })

    if (bizError) {
      setLoading(false)
      setServerError(friendlyAuthError(bizError))
      return
    }

    setLoading(false)
    navigate('/dashboard', { replace: true })
  }

  return (
    <AuthLayout
      title="Create your business account"
      subtitle="Set up StockWise for your shop in under a minute."
    >
      {serverError && (
        <div className="mb-4">
          <Alert type="error" title="Registration failed">{serverError}</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Your full name"
          placeholder="e.g. Ama Mensah"
          autoComplete="name"
          value={form.fullName}
          onChange={set('fullName')}
          error={errors.fullName}
        />
        <Input
          label="Business name"
          placeholder="e.g. Ama's Provision Store"
          value={form.businessName}
          onChange={set('businessName')}
          error={errors.businessName}
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
          />
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat password"
            value={form.confirmPassword}
            onChange={set('confirmPassword')}
            error={errors.confirmPassword}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary-700 hover:text-primary-800">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
