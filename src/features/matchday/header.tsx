'use client'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {useEffect, useState} from 'react'
import {BriefcaseBusiness, UserRound} from 'lucide-react'
import {motion} from 'motion/react'
import {useReducedMotion} from '../../lib/use-reduced-motion'
import {supabase} from '../../lib/supabase'
import {events} from '../discovery/catalog'
const categories = ['Cricket','Football','Movies','Comedy','Dine Out','Bookings']
export function Header() {
  const path = usePathname()
  const [account, setAccount] = useState(false)
  const [checkoutQuery,setCheckoutQuery] = useState('')
  const reduced = useReducedMotion()
  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_, session) => setAccount(Boolean(session && !session.user.is_anonymous)))
    return () => subscription?.data.subscription.unsubscribe()
  }, [])
  useEffect(()=>{setCheckoutQuery(path==='/checkout' ? window.location.search : '')},[path])
  const category = events.find(event => path.startsWith('/event/' + event.slug))?.category
  return <header className="mast commercial-mast">
    <Link href="/" className="wordmark" aria-label="ROWWISE home"><span className="mark" aria-hidden="true"><i/><i/><i/></span>ROWWISE</Link>
    <nav aria-label="Categories">{categories.map(label => {
      const slug = label.toLowerCase().replace(' ', '-')
      const active = path === '/' + slug || slug === category
      return <Link key={slug} href={'/' + slug} aria-current={active ? 'page' : undefined}>{active && !reduced && <motion.span layoutId="category-pill" className="active-pill" transition={{type:'spring',stiffness:430,damping:34}}/>}<span>{label}</span></Link>
    })}</nav>
    <div className="mast-account"><Link href="/organizer"><BriefcaseBusiness size={14}/><span><span className="organizer-prefix">For </span>Organizers</span></Link><Link href={account ? '/bookings' : '/login?next='+encodeURIComponent(path + checkoutQuery)}><UserRound size={14}/>{account ? 'Account' : 'Sign In'}</Link></div>
  </header>
}
