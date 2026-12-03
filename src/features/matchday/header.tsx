'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {useEffect, useState} from 'react'
import {BriefcaseBusiness, UserRound} from 'lucide-react'
import {supabase} from '../../lib/supabase'
import {events} from '../discovery/catalog'
const categories = ['Cricket','Football','Movies','Comedy','Dine Out','Bookings']
export function Header() {
  const path = usePathname()
  const [account, setAccount] = useState(false)
  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_, session) => setAccount(Boolean(session && !session.user.is_anonymous)))
    return () => subscription?.data.subscription.unsubscribe()
  }, [])
  const category = events.find(event => path.startsWith('/event/' + event.slug))?.category
  return <header className="mast commercial-mast">
    <Link href="/" className="wordmark" aria-label="ROWWISE home"><span className="mark" aria-hidden="true"><i/><i/><i/></span>ROWWISE</Link>
    <nav aria-label="Categories">{categories.map(label => {
      const slug = label.toLowerCase().replace(' ', '-')
      return <Link key={slug} href={'/' + slug} aria-current={path === '/' + slug || slug === category ? 'page' : undefined}>{label}</Link>
    })}</nav>
    <div className="mast-account"><Link href="/organizer"><BriefcaseBusiness size={15}/>For Organizers</Link><Link href={account ? '/bookings' : '/login?next='+encodeURIComponent(path + (typeof window !== 'undefined' && path === '/checkout' ? window.location.search : ''))}><UserRound size={15}/>{account ? 'Account' : 'Sign In'}</Link></div>
  </header>
}
