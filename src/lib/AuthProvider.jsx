import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { PageLoader } from '../components/ui/Spinner'

const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setAuthError('')
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setLoading(false)
      } else {
        setProfile(null)
        setLoading(true)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Load the profile (role, business, name) whenever the signed-in user changes.
  const userId = session?.user?.id
  useEffect(() => {
    if (!userId) {
      setProfile(null)
      setLoading(false)
      return
    }

    let cancelled = false

    ;(async () => {
      setLoading(true)
      setProfile(null)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, business_id, role, full_name, is_active')
        .eq('id', userId)
        .maybeSingle()

      if (cancelled) return
      if (error) {
        console.error('Failed to load profile:', error.message)
        setAuthError('We could not verify this account. Please sign out and try again.')
        setProfile(null)
      } else if (!data) {
        setAuthError('No business profile is linked to this account. Ask the business owner or create a business account.')
        setProfile(null)
      } else if (data.is_active === false) {
        setAuthError('This account has been deactivated. Contact the business owner.')
        setProfile(null)
        await supabase.auth.signOut()
      } else {
        setProfile(data)
        setAuthError('')
      }
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  const value = {
    session,
    user: session?.user || null,
    profile,
    loading,
    authError,
    isOwner: profile?.role === 'owner',
    signOut: () => supabase.auth.signOut(),
  }

  return loading ? <PageLoader /> : <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
