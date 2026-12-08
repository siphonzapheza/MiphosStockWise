export function friendlyAuthError(error) {
  const message = error?.message || 'Something went wrong. Please try again.'
  if (message.includes('Invalid login credentials')) {
    return 'Wrong email or password. Please try again.'
  }
  if (message.includes('already registered')) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (message.includes('Password should be at least')) {
    return 'Your password is too short. Please use at least 8 characters.'
  }
  if (message.includes('Email not confirmed')) {
    return 'Please confirm your email address first — check your inbox.'
  }
  if (message.includes('already belong to a business')) {
    return 'This account already belongs to a business. Try signing in instead.'
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.'
  }
  if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
    return 'Cannot reach the server. Check your internet connection.'
  }
  return message
}
