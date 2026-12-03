import Link from 'next/link'

export function Header() {
  return <header className="mast">
    <Link href="/" className="wordmark" aria-label="ROWWISE home"><span className="mark" aria-hidden="true"><i/><i/><i/></span>ROWWISE</Link>
    <nav aria-label="Main navigation"><Link href="/cricket">Cricket</Link><Link href="/football">Football</Link><Link href="/movies">Movies</Link><Link href="/comedy">Comedy</Link><Link href="/bookings">Bookings</Link><Link href="/organizer">Studio</Link></nav>
  </header>
}
