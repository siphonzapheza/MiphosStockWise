import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/layout/AuthLayout'
import Button from '../components/ui/Button'
import { Input } from '../components/ui/FormFields'
import Alert from '../components/ui/Alert'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'

export default function ResetPassword() {
  const [email, setEmail] = useState('')
  const [formError, setFormError] = useState('')
  const [serverError, setServerError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    setServerError('')
    if (!email.trim()) {
      setFormError('Please enter your email address.')
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/update-password`,
    })
    setLoading(false)
    if (error) {
      setServerError(friendlyAuthError(error))
      return
    }
    setSent(true)
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to set a new password."
    >
      {sent ? (
        <Alert type="success" title="Check your inbox">
          If an account exists for {email.trim()}, a reset link is on its way. It may take a
          minute to arrive.
        </Alert>
      ) : (
        <>
          {serverError && (
            <div className="mb-4">
              <Alert type="error" title="Could not send reset email">{serverError}</Alert>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={formError}
            />
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Send reset link
            </Button>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm text-slate-600">
        Remembered it?{' '}
        <Link to="/login" className="font-medium text-primary-700 hover:text-primary-800">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
