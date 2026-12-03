'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { guestPass } from '../../features/booking/gateway'
import { Header } from '../../features/matchday/header'
import { money, seatById } from '../../features/venue/geometry'

export default function Page() {
  const [pass, setPass] = useState<Awaited<ReturnType<typeof guestPass>>>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    guestPass().then(value => { if(active) setPass(value) }).catch(() => { if(active) setError(true) })
    return () => {active = false}
  }, [retry])
  return <main className="shell"><Header/><section className="paper">
    <p className="eyebrow">{pass?.guest ?? 'Matchday admission'}</p><h1>Guest pass.</h1>
    <p className="intro">Your confirmed demo tickets are associated with this browser’s guest session.</p>
    {error ? <button className="outline" onClick={() => {setError(false); setRetry(retry+1)}}>Retry loading tickets</button> : !pass ? <p>Loading tickets…</p> : <>
      {pass.hold && <p className="notice"><Link href="/book">Resume your active hold</Link></p>}
      {pass.receipts.length === 0 ? <p className="empty">You haven’t booked a seat yet.</p> : pass.receipts.map((receipt,i) =>
        <article className="stub" key={receipt.reference + i}><div><p className="eyebrow">Northline Park · Demo ticket</p><h2>The Northline Derby</h2><p>12 December · 19:30</p><p>{receipt.seats.join(' / ')}</p></div>
        <div><strong>{receipt.reference}</strong><p>{money(receipt.seats.reduce((sum,id) => sum + (seatById.get(id)?.price ?? 0),0))}</p></div></article>)}
    </>}
    <Link className="action primary" href="/book">Choose seats</Link>
  </section></main>
}
