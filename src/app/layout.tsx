import type { Metadata } from 'next'
import './styles.css'

export const metadata: Metadata = {
  title: 'ROWWISE | The world, from your seat',
  description: 'Explore events, preview your sightline, and choose seats with confidence.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
