'use client'

import {photo, venuePhotos} from '../discovery/photos'
import Link from 'next/link'
import {useEffect, useMemo, useState, type FormEvent} from 'react'
import {Header} from '../matchday/header'
import {eventVenue,eventTime,type Event} from '../discovery/catalog'
import {diningSpots, vibes, type Vibe} from './dining'
import {buildItinerary, travelModes, type Itinerary, type PlanInput} from './itinerary'
import './plan.css'

const defaults: PlanInput = {origin:'',vibe:'Friends',seat:'',dining:'',preference:'',journeyMinutes:45,mode:'Transit'}

export function Plan({event}:{event:Event}) {
  const venue = eventVenue(event)
  const [input,setInput] = useState(defaults)
  const [submitted,setSubmitted] = useState(defaults)
  const [tailored,setTailored] = useState<Itinerary>()
  const [busy,setBusy] = useState(false)
  const result = useMemo(()=>tailored ?? buildItinerary(event,submitted),[tailored,event,submitted])
  const spots = diningSpots.filter(spot=>spot.venue===venue.slug)
  const dinnerPhoto = result.restaurant?.id === 'church-street-social' ? photo('church-street-social','Butter chicken biryani at Church Street SOCIAL') : undefined
  const close = result.restaurant?.close
  useEffect(()=>{
    const query = new URLSearchParams(location.search)
    const vibe = query.get('vibe') as Vibe
    const requested = {...defaults,seat:query.get('seat') ?? '',dining:query.get('dining') ?? '',vibe:vibes.includes(vibe) ? vibe : defaults.vibe}
    if (!requested.seat) {
      try {
        const hold = JSON.parse(sessionStorage.getItem('rowwise.active-hold.' + event.slug) ?? 'null')
        if (Date.parse(hold?.expiresAt) > Date.now() && typeof hold.seats?.[0] === 'string') requested.seat = hold.seats[0]
      } catch {}
    }
    setInput(requested)
    setSubmitted(requested)
    setTailored(undefined)
  },[event.slug])

  function update<K extends keyof PlanInput>(field:K,value:PlanInput[K]) {
    setInput(previous=>({...previous,[field]:value}))
  }
  async function generate(e:FormEvent) {
    e.preventDefault()
    if (busy) return
    setSubmitted(input)
    setTailored(undefined)
    setBusy(true)
    try {
      const response = await fetch('/api/itinerary',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...input,event:event.slug}),signal:AbortSignal.timeout(6500)})
      if (response.ok) setTailored((await response.json()).itinerary)
    } catch {
      setTailored(buildItinerary(event,input))
    } finally {
      setBusy(false)
    }
  }

  return <main className="shell discovery concierge"><Header/>
    <header className="outing-heading"><img src={venuePhotos[venue.slug][0].src} alt={venuePhotos[venue.slug][0].caption}/>
      <p className="eyebrow">Whole night out · {venue.city}</p>
      <h1>Your event itinerary</h1>
      <p>{event.title}</p><small>{venue.name} · {eventTime(event)}</small>
    </header>
    <div className="plan-grid">
      <form onSubmit={generate}>
        <label>Starting point<input value={input.origin} onChange={e=>update('origin',e.target.value)} maxLength={120} placeholder="Neighbourhood or station"/></label>
        <div className="outing-pair">
          <fieldset><legend>Travel by</legend><div className="outing-vibes">{travelModes.map(mode=><button type="button" key={mode} aria-pressed={input.mode===mode} onClick={()=>update('mode',mode)}>{mode}</button>)}</div></fieldset>
          <label>Trip length (min)<input type="number" min={1} max={720} required value={input.journeyMinutes || ''} onChange={e=>update('journeyMinutes',Number(e.target.value))}/></label>
        </div>
        <fieldset><legend>Who’s going?</legend><div className="outing-vibes">{vibes.map(vibe=><button type="button" aria-pressed={input.vibe===vibe} key={vibe} onClick={()=>setInput(previous=>({...previous,vibe,dining:''}))}>{vibe}</button>)}</div></fieldset>
        <label>Dinner<select value={input.dining} onChange={e=>update('dining',e.target.value)}><option value="">Match my group</option>{spots.map(spot=><option key={spot.id} value={spot.id}>{spot.name}</option>)}</select></label>
        <button className="primary" disabled={busy}>{busy?'Updating…':'Update itinerary'}</button>
        <p className="catalog-note">Departure uses your travel allowance. Check live journey times and the last kitchen order before setting off.</p>
      </form>
      <aside className="plan-result" aria-live="polite" aria-label="Event itinerary">
        <section><img className="timeline-photo" src={venuePhotos[venue.slug][1].src} alt={venuePhotos[venue.slug][1].caption}/><span>Before · {result.departure} departure</span><h2>Get to the venue</h2><div className="plan-badges"><span>{submitted.journeyMinutes} min travel</span>{result.entryGate && <span>Demo entry · {result.entryGate}</span>}</div><p>{result.before}</p><a href={result.directions} target="_blank" rel="noreferrer">Open directions</a></section>
        <section><img className="timeline-photo" src={venuePhotos[venue.slug][0].src} alt={venuePhotos[venue.slug][0].caption}/><span>During · {result.breakLabel.toUpperCase()}</span><h2>Inside the venue</h2><p>{result.during}</p><Link href={`/event/${event.slug}/seats`}>Open seat map</Link></section>
        <section><img className="timeline-photo" src={dinnerPhoto?.src ?? '/photography/dining2.webp'} alt={dinnerPhoto?.caption ?? 'Dining inspiration'}/><span>After · {result.end} scheduled finish</span><h2>{result.restaurant?.name ?? 'The journey home'}</h2>{close !== undefined && <div className="plan-badges"><span>Listed closing time · {String(Math.floor(close/60)%24).padStart(2,'0')}:{String(close%60).padStart(2,'0')}</span></div>}<p>{result.after}</p>{result.restaurant && <a href={result.restaurant.source} target="_blank" rel="noreferrer">Check restaurant details</a>}{dinnerPhoto && <small className="dining-credit">Photo by <a href={dinnerPhoto.source}>{dinnerPhoto.author}</a> · <a href={dinnerPhoto.licenseUrl}>{dinnerPhoto.license}</a> · resized</small>}</section>
      </aside>
    </div>
  </main>
}
