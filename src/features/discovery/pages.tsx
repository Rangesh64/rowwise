import Link from 'next/link'
import { CalendarDays, DoorOpen, MapPin, ScanEye, Ticket, Users, Utensils } from 'lucide-react'
import { Header } from '../matchday/header'
import { events, eventVenue, eventTime, type Category, type Event, getVenue } from './catalog'
import { Gallery } from './gallery'
import { Listings } from './listing'
import { Feature } from './feature'
import { venuePhotos } from './photos'
import './discovery.css'

const labels: Record<Category,string> = {cricket:'Cricket', football:'Football', movies:'Movies', comedy:'Comedy'}

export function EventListing({ category }: { category?: Category }) {
  const list = events.filter(event => !category || event.category === category)
  const featured = list[0]
  return <main className="shell rw-discovery"><Header/><Feature event={featured}/>
    <Listings list={list} title={category ? labels[category] + ' tickets' : 'What’s on'}/>
    {!category && <section className="rw-services"><h2>Plan your visit</h2><div>
      <Link href={`/event/${featured.slug}/seats`}><ScanEye/>Preview a seat in 360°</Link>
      <Link href={`/event/${featured.slug}/seats?finder=1`}><Users/>Find seats together</Link>
      <Link href={`/event/${featured.slug}/plan`}><Utensils/>Plan a night out</Link>
      <Link href="/organizer"><Ticket/>Schedule a ticket drop</Link>
    </div></section>}
    <p className="rw-disclaimer">Demonstration listings · Illustrative seat views · Demo checkout</p>
  </main>
}

export function EventDetail({ event }: { event: Event }) {
  const venue = eventVenue(event)
  return <main className="shell rw-discovery"><Header/><Feature event={event} detail/>
    <div className="rw-detail-links"><Link href={`/venue/${venue.slug}`}><DoorOpen/>Venue details</Link><Link href={`/event/${event.slug}/plan`}><Utensils/>Plan your night out</Link></div>
    <section className="rw-event-facts"><div><p className="rw-small-type">{labels[event.category]}</p><h2>{event.subtitle}</h2></div>
      <div><p><CalendarDays/>{eventTime(event)} · {event.duration} min</p><p><MapPin/>{venue.name}, {venue.city}</p></div></section>
    <Gallery slug={venue.slug}/><p className="rw-disclaimer">Demonstration event · Simulated seat views · Five-minute holds</p></main>
}

export function VenueDetail({ slug }: { slug: string }) {
  const venue = getVenue(slug)!
  const photo = venuePhotos[slug][1]
  return <main className="shell rw-discovery"><Header/><section className="rw-feature rw-venue-feature"><img className="rw-cover-image" src={photo.src} alt={photo.caption} fetchPriority="high"/><div className="rw-scrim"/>
    <div className="rw-feature-copy"><p className="rw-date">{venue.city} / {venue.country}</p><h1>{venue.name}</h1><p>{venue.description}</p></div></section>
    <Gallery slug={slug}/><Listings list={events.filter(e => e.venue === slug)} title="At this venue"/></main>
}
