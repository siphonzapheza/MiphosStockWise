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

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // Load the profile (role, business, name) whenever the signed-in user changes.
  const userId = session?.user?.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false

    ;(async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, business_id, role, full_name, is_active')
        .eq('id', userId)
        .maybeSingle()

      if (cancelled) return
      if (error) {
        console.error('Failed to load profile:', error.message)
        setProfile(null)
      } else {
        setProfile(data)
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
    isOwner: profile?.role === 'owner',
    signOut: () => supabase.auth.signOut(),
  }

  return loading ? <PageLoader /> : <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
