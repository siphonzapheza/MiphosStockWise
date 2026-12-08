import { useEffect, useState } from 'react'
import { UserPlus, Users } from 'lucide-react'
import Card, { CardBody, CardHeader } from '../components/ui/Card'
import DataTable from '../components/ui/DataTable'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import { Input } from '../components/ui/FormFields'
import { useToast } from '../components/ui/toastContext'
import { supabase } from '../lib/supabase'
import { friendlyAuthError } from '../lib/errors'

const columns = [
  { key: 'full_name', header: 'Name' },
  {
    key: 'email',
    header: 'Email',
    render: () => <span className="text-slate-400">—</span>,
  },
  {
    key: 'role',
    header: 'Role',
    render: (row) => <Badge tone={row.role === 'owner' ? 'info' : 'neutral'}>{row.role}</Badge>,
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge tone={row.is_active ? 'success' : 'danger'}>
        {row.is_active ? 'Active' : 'Deactivated'}
      </Badge>
    ),
  },
]

export default function StaffManagement() {
  const toast = useToast()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [form, setForm] = useState({ fullName: '', email: '' })
  const [formErrors, setFormErrors] = useState({})
  const [inviting, setInviting] = useState(false)
  const [busyRow, setBusyRow] = useState(null)

  const loadStaff = async () => {
    setLoading(true)
    setLoadError(false)
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, is_active')
      .order('created_at', { ascending: true })
    if (error) {
      setLoadError(true)
      setLoading(false)
      return
    }
    setStaff(data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadStaff()
  }, [])

  const handleInvite = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.fullName.trim()) next.fullName = "Please enter the staff member's name."
    if (!form.email.trim()) next.email = 'Please enter an email address.'
    setFormErrors(next)
    if (Object.keys(next).length > 0) return

    setInviting(true)
    const { error } = await supabase.rpc('create_staff_profile', {
      p_email: form.email.trim(),
      p_full_name: form.fullName.trim(),
    })
    setInviting(false)

    if (error) {
      toast.error('Could not add staff member', friendlyAuthError(error))
      return
    }

    setInviteOpen(false)
    setForm({ fullName: '', email: '' })
    toast.success('Staff member added', 'They can now sign in and record sales and stock deliveries.')
    loadStaff()
  }

  const toggleActive = async (row) => {
    setBusyRow(row.id)
    const { error } = await supabase
      .from('profiles')
      .update({ is_active: !row.is_active })
      .eq('id', row.id)
    setBusyRow(null)
    if (error) {
      toast.error('Update failed', friendlyAuthError(error))
      return
    }
    toast.success(
      row.is_active ? 'Staff deactivated' : 'Staff reactivated',
      row.is_active
        ? 'They can no longer sign in.'
        : 'They can sign in again.'
    )
    loadStaff()
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setInviteOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add staff member
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Your team"
          subtitle="Only you, the owner, can add or deactivate staff accounts"
        />
        <CardBody className="p-0">
          {loadError ? (
            <ErrorState
              title="Could not load your team"
              description="Check your connection and try again."
              onRetry={loadStaff}
            />
          ) : (
            <DataTable
              columns={columns}
              rows={staff}
              rowKey={(row) => row.id}
              loading={loading}
              emptyState={
                <EmptyState
                  icon={Users}
                  title="No staff accounts yet"
                  description="Add staff so they can record sales and stock deliveries. Staff cannot change products or manage accounts."
                />
              }
            />
          )}
        </CardBody>
      </Card>

      {staff.filter((s) => s.role === 'staff').length > 0 && (
        <Card>
          <CardHeader title="Staff actions" subtitle="Deactivate someone to instantly remove their access" />
          <CardBody>
            <ul className="divide-y divide-slate-100">
              {staff
                .filter((s) => s.role === 'staff')
                .map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{s.full_name}</p>
                      <p className="text-xs text-slate-500">
                        {s.is_active ? 'Currently has access' : 'No access'}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={s.is_active ? 'secondary' : 'primary'}
                      loading={busyRow === s.id}
                      onClick={() => toggleActive(s)}
                    >
                      {s.is_active ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </li>
                ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Add staff member">
        <div className="mb-4">
          <Alert type="info" title="How staff access works">
            The staff member registers with the email you enter here (password of their choice),
            then you add them by that email. Until they register, you&apos;ll see a friendly message.
          </Alert>
        </div>
        <form onSubmit={handleInvite} className="space-y-4" noValidate>
          <Input
            label="Staff member's full name"
            placeholder="e.g. Kwame Osei"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            error={formErrors.fullName}
          />
          <Input
            label="Their email address"
            type="email"
            placeholder="staff@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            error={formErrors.email}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={inviting}>
              Add staff member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
