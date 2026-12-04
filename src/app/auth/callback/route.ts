import {createServerClient} from '@supabase/ssr'
import {NextRequest, NextResponse} from 'next/server'
import {returnPath} from '../../../features/auth/redirect'

export async function GET(request: NextRequest) {
  const next = returnPath(request.nextUrl.searchParams.get('next'))
  const destination = new URL(next, request.nextUrl.origin)
  const failure = new URL('/login', request.nextUrl.origin)
  failure.searchParams.set('auth', 'retry')
  failure.searchParams.set('next', next)
  const response = NextResponse.redirect(destination)
  const code = request.nextUrl.searchParams.get('code')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  if (code && url && key) {
    const client = createServerClient(url, key, {cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: entries => entries.forEach(({name,value,options}) => response.cookies.set(name,value,options)),
    }})
    try {
      const {error} = await client.auth.exchangeCodeForSession(code)
      if (!error) return response
    } catch {}
  }
  response.headers.set('Location', failure.href)
  return response
}
