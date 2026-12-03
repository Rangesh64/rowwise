'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { sections, seats, money } from '../venue/geometry'
import { snapshot, subscribe } from '../booking/gateway'
import { isAvailable, type Inventory } from '../booking/inventory'
import { Header } from './header'
const Stadium = dynamic(() => import('../venue/stadium'), { ssr: false })
const initial = seats.find(seat => seat.id === '101-D-10')!
export function Opening() {
  const [seat, select] = useState(initial)
  const [inside, setInside] = useState(false)
  const [inventory, setInventory] = useState<Inventory>({})
  const [now, setNow] = useState(0)
  useEffect(() => {
    let current = true
    let revision = 0
    const refresh = async () => {
      const request = ++revision
      try {
        const data = await snapshot()
        if (current && revision === request) {setInventory(data.inventory);setNow(data.now)}
      } catch { /* The venue preview remains usable while availability reconnects. */ }
    }
    void refresh()
    const stop = subscribe(refresh)
    const timer = setInterval(refresh, 12000)
    return () => {current = false;stop();clearInterval(timer)}
  }, [])
  const section = sections.find(item => item.code === seat.section)!
  return <main className="shell"><Header/>
    <article className="cover">
      <div className="cover-heading"><p className="eyebrow">NORTHLINE PARK · MUMBAI</p><h1>The Northline<br/><em>Derby.</em></h1>
      <p className="fixture">Saturday, 12 December <span>19:30 kickoff</span></p></div>
      <section className="scene cover-model" aria-label="Interactive Northline Park model">
        <Stadium selected={seat} picks={[]} viewpoint={inside} seatStatus={id => inventory[id]?.booked ? 'booked' : isAvailable(inventory,id,now) ? 'available' : 'held'} onPick={select}/>
        <span className="scene-label">Simulated stadium</span><button className="scene-toggle" onClick={() => setInside(!inside)}>{inside ? 'Back to overview' : 'See the sightline'}</button>
        <p className="scene-hint">{inside ? 'Drag to look around' : 'Drag to rotate · Select a seat to preview'}</p>
      </section>
      <div className="cover-box"><label htmlFor="stand" className="eyebrow">Explore a stand</label>
      <select id="stand" value={seat.section} onChange={e => select(seats.find(s => s.section === e.target.value && s.row === 'D' && s.number === 9)!)}>{sections.map(s => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}</select>
      <p>{section.name} <strong>{money(seat.price)} / seat</strong></p>
      <Link className="primary action" href={'/book?seat=' + seat.id}>Choose seats</Link></div>
    </article><footer className="folio"><span>Northline Park · Fictional venue</span><Link href="/organizer">Match operations</Link></footer>
  </main>
}
