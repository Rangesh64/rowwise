import Link from 'next/link'

export function Header() {
  return <header className="mast">
    <Link href="/" className="wordmark" aria-label="ROWWISE matchday"><span className="mark" aria-hidden="true"><i/><i/><i/></span>ROWWISE</Link>
    <nav aria-label="Main navigation"><Link href="/book">Seat map</Link><Link href="/pass">Guest pass</Link></nav>
  </header>
}
