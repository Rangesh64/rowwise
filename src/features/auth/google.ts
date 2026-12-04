import {supabase} from '../../lib/supabase'
import {returnPath} from './redirect'

export function callbackURL(next: string) {
  const url = new URL('/auth/callback', window.location.origin)
  url.searchParams.set('next', returnPath(next))
  return url.href
}

export async function startGoogle(next: string) {
  if (!supabase) throw Error('Sign-in is unavailable. Please try again later.')
  const settings = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/settings', {
    headers: {apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!}, signal:AbortSignal.timeout(6000),
  })
  if (!settings.ok || !(await settings.json()).external?.google) {
    throw Error('Google sign-in is unavailable. Sign in with email or continue as a guest at checkout.')
  }
  const {error} = await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:callbackURL(next)}})
  if (error) throw Error('Google sign-in could not start. Please try email instead.')
}
