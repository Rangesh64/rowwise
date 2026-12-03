'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {Header} from '../matchday/header'
import {guestPass} from '../booking/gateway'
import {events,getEvent,eventVenue,eventTime,formatPrice} from '../discovery/catalog'
import {supabase} from '../../lib/supabase'
import {venuePhotos} from '../discovery/photos'
import {gateFor} from '../venue/sightline'
import type {Hold,Receipt} from '../booking/inventory'
export function History(){const [data,setData]=useState<{guest:string;hold:Hold|null;receipts:Receipt[]}|null>(null),[error,setError]=useState('')
 useEffect(()=>{guestPass().then(async pass=>{const user=(await supabase?.auth.getSession())?.data.session?.user;const saved:Receipt[]=user?JSON.parse(sessionStorage.getItem('rowwise.pass.'+user.id)??'[]'):[];setData({...pass,receipts:[...pass.receipts,...saved.filter(s=>!pass.receipts.some(r=>r.reference===s.reference))]})}).catch(e=>setError(e.message))},[])
 async function logout(){await supabase?.auth.signOut();location.href='/'}
 return <main className="shell discovery"><Header/><section className="venue-hero"><p className="eyebrow">YOUR ROWWISE</p><h1>Your nights out.</h1><p>{data?.guest??'Loading your bookings…'}</p></section>{error&&<p role="alert">{error}</p>}{data?.hold&&<p className="history-hold">You have seats on hold. <Link href={`/checkout?event=${data.hold.eventId??events[4].slug}`}>Finish checkout</Link></p>}<section className="history-list">{data?.receipts.length?data.receipts.map(receipt=>{const event=getEvent(receipt.eventId??'northline-derby')??events[4],venue=eventVenue(event);return <article key={receipt.reference}><img className="pass-photo" src={venuePhotos[venue.slug][0].src} alt={venuePhotos[venue.slug][0].caption}/><span>DEMO PASS / {receipt.reference}</span><h2>{event.title}</h2><p>{venue.name} · {eventTime(event)}</p><p>{receipt.seats.map(id=>{const code=id.split(':').pop()!;return <span key={id}>{gateFor(code.split('-')[0])} · {code} </span>})}</p><strong>{formatPrice(receipt.total??0,venue.currency)}</strong><div className="pass-bars" aria-hidden="true"/></article>}):data&&<p>No confirmed bookings yet. <Link href="/">Explore events</Link></p>}</section><div className="history-actions"><Link href="/login">Sign in</Link><button className="text-button" onClick={logout}>Sign out</button></div></main>}
