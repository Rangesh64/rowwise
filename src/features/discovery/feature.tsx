'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Box, Camera, MapPin, Ticket } from 'lucide-react'
import { eventTime, eventVenue, formatPrice, type Event } from './catalog'
import { venuePhotos } from './photos'
import { layoutFor } from '../venue/layout'
import type { Seat } from '../venue/geometry'

const Stadium = dynamic(() => import('../venue/stadium'), { ssr: false, loading: () => <p className="rw-loading">Loading venue…</p> })

export function Feature({ event, detail = false, carousel = false }: { event: Event; detail?: boolean; carousel?: boolean }) {
  const [model, setModel] = useState(false)
  const [seat, setSeat] = useState<Seat>()
  const venue = eventVenue(event)
  const photo = venuePhotos[venue.slug][0]
  const layout = useMemo(() => model ? layoutFor(event) : undefined, [event, model])
  return <section className={'rw-feature' + (model ? ' rw-model' : '')}>
    <img className="rw-cover-image" src={photo.src} alt={photo.caption} fetchPriority="high"/>
    <div className="rw-scrim"/>
    <div className="rw-feature-top"><span className="rw-kicker">{detail ? event.category : 'Featured event'} <b> / </b> {venue.city}</span>
      <button className="rw-view-switch" onClick={() => setModel(!model)} aria-pressed={model}>{model ? <Camera size={16}/> : <Box size={16}/>} {model ? 'Photo' : 'Explore 3D'}</button></div>
    {model && layout && <div className="rw-feature-model"><Stadium layout={layout} selected={seat} picks={seat ? [seat.id] : []} viewpoint={false} onPick={setSeat} seatStatus={() => 'available'}/><span>Simulated venue · Drag to rotate</span></div>}
    <div className="rw-feature-copy"><div className="hero-badges"><p className="rw-date">{eventTime(event)}</p>{carousel && <><span>360° seat view</span><span>Live inventory</span></>}</div><h1>{event.title}</h1>
      <p className="rw-place"><MapPin size={16}/>{venue.name}</p><div className="rw-feature-actions">
        <Link className="rw-button" href={`/event/${event.slug}${carousel ? '/seats?view=3d' : detail ? '/seats' : ''}`}><Ticket size={17}/>{carousel ? 'Pick Seats in 3D' : detail ? 'Choose seats' : 'Explore event'}</Link>
        {carousel ? <Link className="rw-view-switch" href={`/event/${event.slug}/plan`}>Plan My Night</Link> : <span>From <strong>{formatPrice(event.price,venue.currency)}</strong></span>}</div></div>
    {!model && <a className="rw-photo-credit" href={photo.source} aria-label={`Photo by ${photo.author}`}>Photo credit</a>}
  </section>
}
