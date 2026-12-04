'use client'

import {Ticket, UserRound} from 'lucide-react'
import Link from 'next/link'
import {useEffect, useState} from 'react'
import {supabase} from '../../lib/supabase'
import {guestPass} from '../booking/gateway'
import type {Hold, Receipt} from '../booking/inventory'
import {events, eventTime, eventVenue, formatPrice, getEvent} from '../discovery/catalog'
import {venuePhotos} from '../discovery/photos'
import {Header} from '../matchday/header'
import {gateFor} from '../venue/sightline'

// Code 39 narrow/wide patterns for the hexadecimal booking reference and its guard.
const characters = '0123456789ABCDEF*'
const patterns = [0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,0x109,0x049,0x148,0x019,0x118,0x058,0x094]

function Barcode({reference}:{reference:string}) {
  if (!/^[A-F0-9]{8}$/.test(reference)) return null
  return <div className="wallet-barcode" role="img" aria-label={'Barcode for booking '+reference}>{[...('*'+reference+'*')].map((character,index) => {
    const pattern = patterns[characters.indexOf(character)]
    return <span key={index} aria-hidden="true">{Array.from({length:9},(_,i)=><i key={i} style={{width:(pattern & (0x100 >> i)) ? 4.5 : 1.5}}/>)}</span>
  })}</div>
}

function PassCard({receipt, full}:{receipt:Receipt;full:boolean}) {
  const event = getEvent(receipt.eventId ?? 'northline-derby') ?? events[4]
  const venue = eventVenue(event)
  const photo = venuePhotos[venue.slug][0]
  return <article className="wallet-ticket">
    <img className="pass-photo" src={photo.src} alt={photo.caption}/>
    <div className="wallet-ticket-body">
      <p className="eyebrow">Demo pass · {receipt.reference}</p>
      <h2>{event.title}</h2>
      <p>{venue.name} · {eventTime(event)}</p>
      <div className="wallet-ticket-seats">{receipt.seats.map(id => {
        const [section,row,seat] = (id.split(':').at(-1) ?? id).split('-')
        return <dl key={id}>{[['Entry',gateFor(section)],['Section',section],['Row',row],['Seat',seat]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      })}</div>
      <Barcode reference={receipt.reference}/>
      <p>Total · {formatPrice(receipt.total ?? 0,venue.currency)}</p>
      {!full && <Link className="outline action" href={'/pass?ref='+encodeURIComponent(receipt.reference)}>Open full pass</Link>}
    </div>
  </article>
}

export function History({reference}:{reference?:string}) {
  const [data,setData] = useState<{hold:Hold|null;receipts:Receipt[];account:boolean;email?:string}>()
  const [error,setError] = useState('')
  useEffect(()=>{
    let active = true
    guestPass().then(async pass=>{
      const user = (await supabase?.auth.getSession())?.data.session?.user
      const saved:Receipt[] = user ? JSON.parse(sessionStorage.getItem('rowwise.pass.'+user.id) ?? '[]') : []
      if (active) setData({...pass,account:!!user && !user.is_anonymous,email:user?.email,receipts:[...pass.receipts,...saved.filter(s=>!pass.receipts.some(r=>r.reference===s.reference))]})
    }).catch(()=>{if(active)setError('Could not load your bookings. Please refresh and try again.')})
    return ()=>{active=false}
  },[])
  const receipts = data?.receipts.filter(receipt=>!reference || receipt.reference===reference) ?? []
  return <main className="shell discovery wallet"><Header/>
    <section className="venue-hero"><p className="eyebrow">Your Rowwise</p><h1>{reference ? 'Your pass' : 'Your bookings'}</h1></section>
    {data && <section className="wallet-account" aria-label="Account">
      <strong><UserRound size={19}/>{data.account ? data.email ?? 'Signed in' : 'Guest'}</strong>
      {data.account ? <button className="outline" onClick={async()=>{await supabase?.auth.signOut();location.assign('/')}}>Sign out</button> :
        <Link className="outline action" href="/login?next=%2Fbookings">Sign in with Google or Email</Link>}
    </section>}
    {error && <p role="alert">{error}</p>}
    {!error && !data && <p role="status">Loading bookings…</p>}
    {data?.hold && <p className="history-hold">You have seats on hold. <Link href={`/checkout?event=${data.hold.eventId ?? events[4].slug}`}>Finish checkout</Link></p>}
    {receipts.length > 0 && <section className="history-list">{receipts.map(receipt=><PassCard key={receipt.reference} receipt={receipt} full={!!reference}/>)}</section>}
    {reference && <Link className="outline action" href="/bookings">Back to bookings</Link>}
    {data && !receipts.length && <section className="wallet-empty">
      <span className="wallet-ticket-icon"><Ticket size={28}/></span><h2>{reference ? 'Pass unavailable' : 'No bookings yet'}</h2>
      <p>{reference ? 'Check your booking history for this pass.' : 'Your confirmed tickets will appear here.'}</p>
      <Link className="primary action" href="/">Explore Live Events</Link>
    </section>}
    {data && !reference && !receipts.length && <section className="wallet-picks" aria-label="Featured events">{[events[0],events[2],events[3]].map(event=>{
      const photo=venuePhotos[event.venue][0]
      return <Link key={event.slug} href={`/event/${event.slug}`}><img src={photo.src} alt="" loading="lazy"/><span>{event.title}</span></Link>
    })}</section>}
  </main>
}
