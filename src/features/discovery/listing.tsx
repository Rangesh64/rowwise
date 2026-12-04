'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, MapPin, Search, Ticket } from 'lucide-react'
import { snapshot } from '../booking/gateway'
import { isAvailable } from '../booking/inventory'
import { layoutFor } from '../venue/layout'
import { sightline } from '../venue/sightline'
import { eventTime, eventVenue, formatPrice, type Event } from './catalog'
import { venuePhotos } from './photos'

function EventCard({ event }: { event: Event }) {
  const venue = eventVenue(event)
  const photo = venuePhotos[venue.slug][0]
  const [quote, setQuote] = useState<{count:number;score:number;price:number}|null>(null)
  useEffect(() => {
    let alive = true
    const layout = layoutFor(event)
    async function refresh() {
      try {
        const { inventory, now } = await snapshot(event.slug)
        const available = layout.seats.filter(s => isAvailable(inventory,s.id,now))
        let price = Infinity, score = 0
        for (const seat of available) {
          price = Math.min(price, inventory[seat.id]?.price ?? seat.price)
          score = Math.max(score, parseInt(sightline(seat,layout,false)['Deal score']))
        }
        if (alive) setQuote({count:available.length,price,score})
      } catch { if (alive) setQuote(null) }
    }
    void refresh()
    const timer = window.setInterval(() => { if (!document.hidden) void refresh() },20000)
    return () => { alive = false; clearInterval(timer) }
  }, [event])
  return <Link className="rw-event-card" href={`/event/${event.slug}`}>
    <div className="rw-card-image"><img src={photo.src} alt={photo.caption} loading="lazy"/><span className="rw-card-category">{event.category}</span>
      {quote && quote.count > 0 && <span className="rw-score" title="Highest modeled seat value currently available">Deal {quote.score}/10</span>}</div>
    <p className="rw-card-date">{eventTime(event)}</p><h3>{event.title}</h3><p className="rw-card-place"><MapPin size={14}/>{venue.name} · {venue.city}</p>
    <div className="rw-card-foot"><strong>From {formatPrice(quote?.count ? quote.price : event.price,venue.currency)}</strong><small>{quote ? quote.count ? `${quote.count} available` : 'Sold out' : 'View seat map'}</small><ArrowUpRight className="rw-card-arrow" size={17} aria-hidden="true"/></div>
  </Link>
}

export function Listings({ list, title }: { list: Event[]; title: string }) {
  const [query, setQuery] = useState(''), [city,setCity] = useState('')
  const cities = useMemo(() => [...new Set(list.map(event => eventVenue(event).city))], [list])
  const visible = list.filter(event => {
    const venue = eventVenue(event)
    return (!city || venue.city === city) && [event.title,venue.name,venue.city,event.category].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })
  return <section className="rw-listings"><div className="rw-section-heading"><h2>{title}</h2><span className="rw-count">{visible.length} {visible.length === 1 ? 'event' : 'events'}</span></div>
    <div className="rw-filter-row"><label className="rw-search"><Search size={17}/><input type="search" aria-label="Search events and venues" placeholder="Search events or venues" value={query} onChange={e => setQuery(e.target.value)}/></label>
      {cities.length > 1 && <select aria-label="Filter by city" value={city} onChange={e => setCity(e.target.value)}><option value="">All cities</option>{cities.map(c => <option key={c}>{c}</option>)}</select>}</div>
    <div className="rw-cards">{visible.map(event => <EventCard key={event.slug} event={event}/>)}</div>
    {!visible.length && <div className="rw-empty"><Ticket/><p>No events match your filters.</p><button onClick={() => {setCity('');setQuery('')}}>Clear filters</button></div>}
  </section>
}
