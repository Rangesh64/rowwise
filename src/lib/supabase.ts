import { createBrowserClient, createChunks, isChunkLike, stringToBase64URL } from '@supabase/ssr'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

// Keep the guest identity that owns existing bookings when upgrading to cookie storage.
if (url && typeof window !== 'undefined') {
  const name = 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token'
  const saved = localStorage.getItem(name)
  if (saved && !document.cookie.split(';').some(part => isChunkLike(part.trim().split('=')[0], name))) {
    for (const chunk of createChunks(name, 'base64-' + stringToBase64URL(saved))) {
      document.cookie = chunk.name + '=' + chunk.value + '; Path=/; SameSite=Lax; Max-Age=34560000' + (location.protocol === 'https:' ? '; Secure' : '')
    }
  }
  if (document.cookie.split(';').some(part => isChunkLike(part.trim().split('=')[0], name))) localStorage.removeItem(name)
}
export const supabase = url && key ? createBrowserClient(url, key) : null
