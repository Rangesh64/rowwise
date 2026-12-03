'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Header } from '../../../features/matchday/header'
import { snapshot, subscribe } from '../../../features/booking/gateway'
import { money } from '../../../features/venue/geometry'
import { standReport, projectOffer } from '../../../features/operations/projection'

export default function Page() {
  const [report, setReport] = useState<ReturnType<typeof standReport>>([])
  const [offline, setOffline] = useState(false)
  const [code, setCode] = useState('101')
  const [quantity, setQuantity] = useState(12)
  const [discount, setDiscount] = useState(10)
  const [result, setResult] = useState('')
  const [brief, setBrief] = useState('')
  const [loading, setLoading] = useState(false)
  const [local, setLocal] = useState(false)
  useEffect(() => {
    setLocal(['localhost','127.0.0.1'].includes(location.hostname))
    let active = true
    let revision = 0
    const refresh = async () => {
      const current = ++revision
      try {
        const data = await snapshot('northline-derby')
        if (active && current === revision) {setReport(standReport(data.inventory,data.now)); setOffline(false)}
      } catch {if (active && current === revision) setOffline(true)}
    }
    void refresh()
    const stop = subscribe(refresh)
    const tick = setInterval(refresh, 12000)
    return () => {active=false;stop();clearInterval(tick)}
  },[])
  const selected = report.find(stand => stand.code === code)
  const offer = selected && projectOffer(selected.available, selected.price, quantity, discount)
  async function explain() {
    if(!selected || !offer) return
    setLoading(true)
    try {
      const response = await fetch('/api/brief', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,available:selected.available,price:selected.price,count:offer.count,unit:offer.unit})})
      const data = await response.json()
      setBrief(data.message || 'Local briefing unavailable.')
    } catch {setBrief('The local briefing service is unavailable.')}
    finally {setLoading(false)}
  }
  return <main className="shell"><Header/><section className="paper ops"><p className="eyebrow">Northline Park / Match operations</p>
    <nav className="category-nav" aria-label="Organizer tools"><Link href="/organizer/events">Demo events</Link><Link href="/organizer/studio">Time-travel simulation</Link></nav><h1>Stand report.</h1><p className="intro">Track open seats and active holds by stand. Select a stand to model a ticket offer.</p>
    {offline && <p role="status">Inventory connection interrupted. Reconnecting…</p>}
    {!report.length && !offline && <p>Loading inventory…</p>}
    <table><caption className="sr-only">Inventory by stand</caption><thead><tr><th>Stand</th><th>Free</th><th>Held</th><th>Booked</th></tr></thead><tbody>{report.map(s=><tr key={s.code} className={s.code===code?'active-stand':''}><th scope="row"><button aria-pressed={s.code===code} onClick={()=>{setCode(s.code);setResult('');setBrief('')}}>{s.code} · {s.name}</button></th><td>{s.available}</td><td>{s.held}</td><td>{s.booked}</td></tr>)}</tbody></table>
    {selected && offer && <section className="offer"><p className="eyebrow">Planning simulation · Section {code}</p><h2>Model a ticket offer</h2><p>Preview a discount against current availability. Live prices stay at {money(selected.price)}.</p>
      <div className="offer-controls"><label>Ticket quantity<input type="number" min="1" max="128" value={quantity} onChange={e=>{setQuantity(Number(e.target.value));setResult('');setBrief('')}}/></label>
      <label>Discount<select value={discount} onChange={e=>{setDiscount(Number(e.target.value));setResult('');setBrief('')}}>{[0,5,10,15,20,25,30].map(n=><option key={n} value={n}>{n}%</option>)}</select></label></div>
      <button className="outline" disabled={offline || quantity<1 || quantity>128 || !Number.isInteger(quantity)} onClick={()=>{setResult(`Section ${code} · ${offer.count} tickets at ${money(offer.unit)}. Gross if sold: ${money(offer.gross)}.`);setBrief('')}}>Run projection</button>
      {result && <p className="projection" role="status">{result}</p>}
      {local && result && <button className="text-button" disabled={loading} onClick={explain}>{loading?'Preparing brief…':'Explain this offer with local Ollama'}</button>}
      {brief && <p role="status">{brief}</p>}
    </section>}
  </section></main>
}
