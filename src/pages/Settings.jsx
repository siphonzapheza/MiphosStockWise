import { useEffect, useState } from 'react'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import { Input } from '../components/ui/FormFields'
import Button from '../components/ui/Button'
import { useToast } from '../components/ui/toastContext'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthProvider'
import { friendlyAuthError } from '../lib/errors'

export default function Settings() {
  const toast = useToast()
  const { user, profile, signOut } = useAuth()
  const [businessName, setBusinessName] = useState('')
  const [loadingBusiness, setLoadingBusiness] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadedName, setLoadedName] = useState('')

  useEffect(() => {
    ;(async () => {
      if (!profile?.business_id) return
      const { data, error } = await supabase
        .from('businesses')
        .select('name')
        .eq('id', profile.business_id)
        .maybeSingle()
      setLoadingBusiness(false)
      if (error || !data) {
        toast.error('Could not load business details', 'Please refresh the page.')
        return
      }
      setBusinessName(data.name)
      setLoadedName(data.name)
    })()
  }, [profile?.business_id, toast])

  const handleSave = async (e) => {
    e.preventDefault()
    if (!businessName.trim()) {
      toast.warning('Name required', 'Please enter your business name.')
      return
    }
    setSaving(true)
    const { error } = await supabase
      .from('businesses')
      .update({ name: businessName.trim() })
      .eq('id', profile.business_id)
    setSaving(false)
    if (error) {
      toast.error('Could not save', friendlyAuthError(error))
      return
    }
    setLoadedName(businessName.trim())
    toast.success('Saved', 'Your business name has been updated.')
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader
          title="Business details"
          subtitle="Your business name appears throughout the app"
        />
        <CardBody>
          <form onSubmit={handleSave} className="space-y-4" noValidate>
            <Input
              label="Business name"
              placeholder="e.g. Ama's Provision Store"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              disabled={loadingBusiness}
            />
            <Input label="Your full name" value={profile?.full_name || ''} disabled />
            <Input label="Email address" type="email" value={user?.email || ''} disabled />
            <div className="flex justify-end">
              <Button type="submit" loading={saving} disabled={loadingBusiness || businessName.trim() === loadedName}>
                Save changes
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Your account" subtitle="Sign-out and password options" />
        <CardBody>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Password</p>
              <p className="text-sm text-slate-500">Use the “Forgot your password?” link on the sign-in screen to change it.</p>
            </div>
            <Button variant="secondary" onClick={signOut}>Sign out</Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Danger zone" subtitle="Irreversible actions for your business" />
        <CardBody>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-red-900">Delete this business</p>
              <p className="text-sm text-red-700">
                Permanently removes all products, sales and history. This cannot be undone.
              </p>
            </div>
            <Button
              variant="danger"
              onClick={() =>
                toast.info('Not connected yet', 'Account deletion is wired up in a later stage.')
              }
            >
              Delete business
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
