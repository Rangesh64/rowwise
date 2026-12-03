'use client'
import {useState} from 'react'
import Link from 'next/link'
import {Header} from '../../features/matchday/header'
import {events} from '../../features/discovery/catalog'
import {diningSpots,vibes,type Vibe} from '../../features/concierge/dining'
import '../../features/discovery/discovery.css'
export default function Page(){
  const [filter,setFilter]=useState<Vibe|''>(''),[late,setLate]=useState(false)
  return <main className="shell rw-discovery"><Header/><section className="rw-feature rw-venue-feature"><img src="/photography/dining1.webp" alt="Dining atmosphere" className="rw-cover-image"/><div className="rw-scrim"/><div className="rw-feature-copy"><h1>Dine out</h1><p>Tables for before the show and after the final whistle.</p></div></section><div className="rw-filter-row"><select aria-label="Group type" value={filter} onChange={e=>setFilter(e.target.value as Vibe)}><option value="">All groups</option>{vibes.map(v=><option key={v}>{v}</option>)}</select><label><input type="checkbox" checked={late} onChange={e=>setLate(e.target.checked)}/> Late night</label></div><div className="rw-cards">{diningSpots.filter(s=>(!filter||s.vibes.includes(filter))&&(!late||s.late)).map((s,index)=>{const event=events.find(e=>e.venue===s.venue)!;return <article key={s.id}><div className="rw-card-image"><img src={'/photography/dining'+(index%4+1)+'.webp'} loading="lazy" alt="Dining inspiration"/></div><p className="rw-card-date">{s.area}</p><h2>{s.name}</h2><p>{s.description}</p><Link href={'/event/'+event.slug+'/plan?dining='+s.id+'&vibe='+(filter||s.vibes[0])}>Add to evening plan</Link></article>})}</div></main>
}
