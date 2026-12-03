import type { Metadata } from 'next'
import './styles.css'

export const metadata: Metadata = {
  title: 'ROWWISE — The Northline Derby',
  description: 'Explore Northline Park in 3D and choose your seat for the derby.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>
}
