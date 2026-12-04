import type { Metadata } from 'next'
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import './styles.css'
import './ticketing.css'

const display = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--display-font' })
const body = Inter({ subsets: ['latin'], variable: '--body-font' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--mono-font' })

export const metadata: Metadata = {
  title: 'ROWWISE | The world, from your seat',
  description: 'Explore events, preview your sightline, and choose seats with confidence.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}><body>{children}</body></html>
}
