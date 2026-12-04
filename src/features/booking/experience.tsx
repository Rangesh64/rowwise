'use client'

import {SeatQueue} from './seat-queue'
import {MapViewport} from './map-viewport'
import {sightline,gateFor} from '../venue/sightline'
import {motion} from 'motion/react'
import {useReducedMotion} from '../../lib/use-reduced-motion'
import {Columns2,Keyboard,MapPin,RotateCcw,DoorOpen,Utensils,ShoppingBag,Accessibility} from 'lucide-react'
import Link from 'next/link'
import {Header} from '../matchday/header'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { rowLabels, type Seat } from '../venue/geometry'
import { layoutFor } from '../venue/layout'
import { events, eventVenue, eventTime, formatPrice, type Event } from '../discovery/catalog'
import { supabase } from '../../lib/supabase'
import { confirmHold, guestPass, holdSeats, releaseHold, snapshot, subscribe } from './gateway'
import { bestGroup, countdown, isAvailable, type Hold, type Inventory, type Receipt } from './inventory'

const Stadium = dynamic(() => import('../venue/stadium'), { ssr: false, loading: () => <div className="stadium-canvas scene-error">Loading the stadium…</div> })


export function BookingExperience({startingSeat, event = events[4]}: {startingSeat?: string; event?: Event}) {
  const layout = useMemo(()=>layoutFor(event),[event])
  const {seats,sections} = layout
  const venue = eventVenue(event)
  const money = (amount:number)=>formatPrice(amount,venue.currency)
  const seatById = useMemo(()=>new Map(seats.map(seat=>[seat.id,seat])),[seats])
  const initialSeat = seats.find(seat=>seat.row==='D'&&seat.number===10)!
  const holdStorageKey = `rowwise.active-hold.${event.slug}`
  const [resetKey,setResetKey] = useState(0)
  const [budget,setBudget] = useState('')
  const [accessible,setAccessible] = useState(false)
  const [aisle,setAisle] = useState(false)
  const preferences = {maxPerSeat:budget ? Number(budget):undefined,accessible,aisle}

  const start = seatById.get(startingSeat ?? '') ?? initialSeat
  const [inventory, setInventory] = useState<Inventory>({})
  const [now, setNow] = useState(0)
  const [ready, setReady] = useState(false)
  const [section, setSection] = useState<Seat['section']>(start.section)
  const [focus, setFocus] = useState(start)
  const [picks, setPicks] = useState<string[]>([])
  const [groupSize, setGroupSize] = useState(2)
  const [mode,setMode]=useState<'map'|'venue'|'seat'>('map')
  const viewpoint=mode==='seat'
  const setViewpoint=(value:boolean)=>setMode(value?'seat':'venue')
  const [lighting,setLighting]=useState(false)
  const [amenity,setAmenity]=useState('')
  const [compare,setCompare]=useState<Seat>()
  const [expanded,setExpanded]=useState(false)
  useEffect(()=>{
    const query = new URLSearchParams(location.search)
    const view = query.get('view')
    if (view === '3d' || view === '360') setMode(view === '3d' ? 'venue' : 'seat')
    if (query.has('finder')) setExpanded(true)
  },[])
  const [hold, setHold] = useState<Hold>()
  const [restored, setRestored] = useState(false)
  const [receipt, setReceipt] = useState<Receipt>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const reduceMotion = useReducedMotion()
  const [shortcuts,setShortcuts] = useState(false)
  const [promoted,setPromoted] = useState('')
  const outdoor = layout.kind==='cricket'||layout.kind==='football'
  const lightSwitch = <div className="light-switch" aria-label="Preview lighting">{['Day sun','Night floodlights'].map((label,i)=><button key={label} aria-pressed={lighting===Boolean(i)} onClick={()=>setLighting(Boolean(i))}>{label}</button>)}</div>
  const acceptPromotion = useCallback((next:Hold)=>{
    const place=seatById.get(next.seats[0])
    if(!place)return
    setHold(next);setPicks(next.seats);setFocus(place);setSection(place.section);setExpanded(true);setPromoted(next.id)
  },[seatById])
  const version = useRef(0)
  const skew = useRef(0)
  const request = useRef<{ key: string; id: string } | undefined>(undefined)
  const availability = useRef(inventory)
  const livePicks = useRef(picks)
  const currentHold = useRef(hold)
  const scene = useRef<HTMLElement>(null)
  useEffect(() => { livePicks.current = picks; currentHold.current = hold }, [hold, picks])

  const refresh = useCallback(async () => {
    const serial = ++version.current
    const started = Date.now()
    try {
      const response = await snapshot(event.slug)
      if (serial === version.current) {
        skew.current = response.now - (started + Date.now()) / 2
        setNow(Date.now() + skew.current)
        const prior = availability.current
        const watched = livePicks.current.find(id => response.inventory[id]?.booked && !prior[id]?.booked)
        if (watched && !currentHold.current) setNotice('A selected seat was booked. See the closest available seats below.')
        availability.current = response.inventory
        setInventory(response.inventory)
        setReady(true)
        setNotice(previous => previous.startsWith('Seat availability is temporarily') ? '' : previous)
      }
      return response.inventory
    } catch {
      if (serial === version.current) {
        setReady(false)
        setNotice('Seat availability is temporarily unavailable. Reconnecting…')
      }
      return availability.current
    }
  }, [event.slug,seatById,holdStorageKey])

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(holdStorageKey)
      if (saved) {
        const prior = JSON.parse(saved) as Hold
        if (prior.seats.length && prior.seats.every(id => seatById.has(id))) {
          setHold(prior)
          setPicks(prior.seats)
          const seat = seatById.get(prior.seats[0])!
          setFocus(seat)
          setSection(seat.section)
        }
      }
    } catch {
      sessionStorage.removeItem(holdStorageKey)
    }
    let active = true
    if (supabase) {
      guestPass().then(pass => {
        if (!active) return
        const recovered = pass.hold?.seats.every(id=>seatById.has(id)) ? pass.hold : null
        setHold(recovered ?? undefined)
        if (recovered) {
          setPicks(recovered.seats)
          const seat = seatById.get(recovered.seats[0])
          if (seat) { setSection(seat.section); setFocus(seat) }
        }
      }).catch(() => {}).finally(() => { if (active) setRestored(true) })
    } else setRestored(true)
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!restored) return
    if (hold) sessionStorage.setItem(holdStorageKey, JSON.stringify(hold))
    else sessionStorage.removeItem(holdStorageKey)
  }, [hold, restored])

  useEffect(() => {
    void refresh()
    const stop = subscribe(refresh)
    const reconnect = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', reconnect)
    window.addEventListener('online', reconnect)
    const heartbeat = window.setInterval(refresh, 12000)
    const timer = window.setInterval(() => setNow(Date.now() + skew.current), 1000)
    return () => { version.current++; document.removeEventListener('visibilitychange', reconnect); window.removeEventListener('online', reconnect); stop(); clearInterval(heartbeat); clearInterval(timer) }
  }, [refresh])

  const remaining = hold ? Date.parse(hold.expiresAt) - now : 0
  useEffect(() => {
    if (hold && now && remaining <= 0 && !busy) {
      setHold(undefined)
      setNotice('Your hold expired. You can reserve these seats again if they’re still free.')
      void refresh()
    }
  }, [hold, now, remaining, refresh, busy])

  const selectedSection = sections.find(item => item.code === section)!
  const activeSeats = seats.filter(seat => seat.section === section)
  const status = (id: string) => inventory[id]?.locked ? 'locked' : inventory[id]?.booked ? 'booked' : isAvailable(inventory, id, now) ? 'available' : 'held'
  const focusStatus = status(focus.id)
  const picked = picks.map(id => seatById.get(id)!)
  const total = picked.reduce((sum, seat) => sum + seat.price, 0)
  const conflict = picks.some(id => !isAvailable(inventory, id, now))
  const alternatives:Seat[][]=[]
  if(!hold && (focusStatus!=='available'||conflict)){
    const remaining={...inventory}
    for(let index=0;index<3;index++){
      const group=bestGroup(remaining,Math.max(1,picks.length),focus,now,seats,preferences)
      if(!group.length)break
      alternatives.push(group)
      group.forEach(s=>{remaining[s.id]={id:s.id,booked:true,held_until:null}})
    }
  }
  const choose = (seat: Seat) => {
    setFocus(seat)
    setSection(seat.section)
    setNotice('')
  }
  const selectSeat = (seat: Seat) => {
    choose(seat)
    if (status(seat.id) === 'held') setExpanded(true)
    if (ready && !hold && !busy && isAvailable(inventory,seat.id,now)) {
      setPicks(ids => ids.includes(seat.id) ? ids.filter(id => id !== seat.id) : ids.length < 8 ? [...ids,seat.id] : ids)
    }
  }
  const focusedView = sightline(focus,layout,lighting)
  function moveSeat(event: KeyboardEvent<HTMLButtonElement>, seat: Seat) {
    const movement: Record<string, [number, number]> = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    }
    if (event.key.toLowerCase() === 'v') { event.preventDefault(); preview(); return }
    if(event.key==='Escape'){setViewpoint(false);return}
    if(event.key==='Enter'||event.key===' '){event.preventDefault();if(!hold&&!busy&&isAvailable(inventory,seat.id,now)) {setPicks(previous=>previous.includes(seat.id)?previous.filter(id=>id!==seat.id):previous.length<8?[...previous,seat.id]:previous)};return}
    const step = movement[event.key]
    if (!step) return
    event.preventDefault()
    const row = rowLabels[seat.rowIndex + step[0]]
    const next = seats.find(next=>next.section===seat.section&&next.row===row&&next.number===seat.number+step[1])
    if (next) {
      choose(next)
      document.getElementById(`seat-${next.id}`)?.focus()
    }
  }

  const add = () => {
    setPicks(previous => previous.includes(focus.id) ? previous.filter(id => id !== focus.id) : [...previous, focus.id])
    setReceipt(undefined)
    setNotice('')
  }
  const suggest = (group: Seat[]) => {
    if (!group.length) { setNotice('No adjacent seats are available for that group size.'); return }
    setPicks(group.map(seat => seat.id))
    setReceipt(undefined)
    choose(group[0])
    if (group[0].row !== group[group.length - 1].row) setNotice('One row could not fit everyone. These seats line up across two adjacent rows.')
  }

  async function reserve() {
    if (!picks.length || busy) return
    setBusy(true)
    setNotice('')
    const key = [...picks].sort().join(',')
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() }
    try {
      const result = await holdSeats(picks, request.current.id)
      setHold(result)
      request.current = undefined
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not reserve those seats. Please try again.')
    } finally { await refresh(); setBusy(false) }
  }

  async function finish(cancel: boolean) {
    if (!hold || busy) return
    setBusy(true)
    setNotice('')
    try {
      if (cancel) await releaseHold(hold)
      else { setReceipt(await confirmHold(hold)); setPicks([]) }
      setHold(undefined)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not update your hold. Please try again.')
    } finally { await refresh(); setBusy(false) }
  }

  function preview() {
    setViewpoint(!viewpoint)
    scene.current?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <main className="shell seat-shell" onKeyDown={e=>{
      if(/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))return
      if(e.key.toLowerCase()==='f' && ready && !busy && !hold){e.preventDefault();suggest(bestGroup(inventory,groupSize,focus,now,seats,preferences))}
      if(e.key.toLowerCase()==='v'&&!e.defaultPrevented){e.preventDefault();preview()}
      if(e.key==='?'){setShortcuts(value=>!value)}
      if(e.key==='Escape'){setShortcuts(false);setMode('map');setCompare(undefined);setExpanded(false)}
    }}>
      <Header/>
      <div className="event">
        <div><p className="eyebrow">{venue.name} / {event.category}</p><h1>{event.title}</h1></div>
        <p className="event-meta"><strong>{eventTime(event)}</strong><br/>Demo event · {venue.city}</p>
      </div>

      <div className="workspace">
        <div className="venue-column">
          <div className="view-bar" aria-label="Seat viewport">{(['map','venue','seat'] as const).map((key,i)=><button key={key} type="button" aria-pressed={mode===key} onClick={()=>setMode(key)}>{mode===key && !reduceMotion && <motion.span className="active-pill" layoutId="venue-view" transition={{type:'spring',stiffness:430,damping:34}}/>}<span>{['2D Map','3D Venue','360° View'][i]}</span></button>)}<button aria-label="Reset view" onClick={()=>setResetKey(n=>n+1)}><RotateCcw size={16}/></button></div>
          {mode!=='map' && <>
          <section className="scene" aria-label="Interactive 3D stadium" ref={scene}>
            <Stadium venueSlug={venue.slug} lighting={lighting} layout={layout} resetKey={resetKey} selected={focus} picks={picks} viewpoint={viewpoint} seatStatus={status} onPick={selectSeat} />
          </section>
          {outdoor && lightSwitch}
          {viewpoint && <dl className="metrics">{Object.entries(sightline(focus,layout,lighting)).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}</>}
          <p className="simulation-note">Illustrative layout, not an official venue seat map. All events and payments are demonstrations.</p>
          {mode==='map' && <section className="seat-map" aria-label="Seat map">
            <div className="section-controls">
              <label htmlFor="section">Section</label>
              <select id="section" value={section} onChange={event => {
                const next = seats.find(seat => seat.section === event.target.value)
                if (next) {choose(next);setAmenity('')}
              }}>{sections.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select>
            </div>
            <div className="map-heading"><span>{layout.kind==='cinema'?'SCREEN':layout.kind==='arena'?'STAGE':'FIELD OF PLAY'}</span><span>{money(selectedSection.price)} / seat</span></div>
            <MapViewport section={section} reset={resetKey}><div className="concourse-pins">{[{label:gateFor(section),icon:DoorOpen,where:'Section entrance'},{label:'Restrooms',icon:Accessibility,where:'Entry concourse'},{label:'Food',icon:Utensils,where:'Central concourse'},{label:'Merch',icon:ShoppingBag,where:'Far concourse'}].map(({label,icon:Icon,where})=><button key={label} onClick={()=>setAmenity(where+' · '+label+' · Section '+section)} aria-label={label}><Icon size={16}/>{label}</button>)}</div><div className="rows">
              {rowLabels.map(row => <div className="seat-row" key={row}><span>{row}</span>{activeSeats.filter(seat => seat.row === row).map(seat =>
                <button key={seat.id} id={`seat-${seat.id}`} type="button" tabIndex={focus.id === seat.id ? 0 : -1} onKeyDown={event => moveSeat(event, seat)} className={`seat ${status(seat.id)}${picks.includes(seat.id) ? ' picked' : ''}`}
                  aria-label={`Section ${seat.section}, row ${seat.row}, seat ${seat.number}, ${status(seat.id)}`}
                  aria-pressed={picks.includes(seat.id)} onClick={() => selectSeat(seat)}>{seat.number}</button>)}</div>)}
            </div>
            </MapViewport>{amenity && <p role="status">{amenity} (simulated)</p>}<div className="legend"><span><i/>Available</span><span><i/>Held</span><span><i/>Booked</span><span><i/>Selected</span><span><i/>Upcoming wave</span></div>
            <details><summary>Section amenities</summary><p>{gateFor(section)} · Restrooms at entry · Food and merchandise at concourse level (simulated)</p></details>
          </section>}
          <div className="utility-dock">
            <button aria-pressed={!!compare} onClick={()=>setCompare(compare?undefined:focus)}><Columns2/><span>{compare?'Close comparison':'Compare 2 seats'}<small>{compare?'Choose your second seat':'Compare views and prices'}</small></span></button>
            <Link href={`/event/${event.slug}/plan?seat=${encodeURIComponent(focus.id)}`}><MapPin/><span>Travel & dining<small>Plan from your entry gate</small></span></Link>
            <button aria-expanded={shortcuts} onClick={()=>setShortcuts(!shortcuts)}><Keyboard/><span>Keyboard shortcuts<small>Press ? for keys</small></span></button>
          </div>
          {shortcuts&&<p className="key-guide">Arrow keys move between seats. Enter selects, V previews and F finds a group. Escape closes the preview.</p>}
          {compare && <section className="compare-panel"><h2>Compare seats</h2><p>Choose a second seat on the map.</p>{outdoor && lightSwitch}<div className="comparison">{[compare,focus].map((seat,i)=><article key={i}><strong>{seat.section} / {seat.row}{seat.number}</strong><div className="mini-scene"><Stadium selected={seat} picks={[]} viewpoint layout={layout} venueSlug={venue.slug} lighting={lighting} onPick={()=>{}} seatStatus={status}/></div>{Object.entries(sightline(seat,layout,lighting)).map(([k,v])=><p key={k}>{k} · {v}</p>)}</article>)}</div></section>}
        </div>

        <motion.aside layout={reduceMotion?false:'position'} transition={{type:'spring',stiffness:360,damping:34}} className={'booking '+(expanded?'expanded':'')} aria-label="Booking details">
          <button className="dock-toggle" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{expanded?'Hide details':'Seat details & filters'} · {focus.section} / {focus.row}{focus.number}</button>
          <div className="booking-top">
            <p className="eyebrow">SECTION {focus.section} / {selectedSection.name}</p>
            <div className="seat-title"><h2>Seat {focus.row}{focus.number}</h2><strong>{money(focus.price)}</strong></div>
            <p className="seat-state" data-status={focusStatus}>{focusStatus === 'held' ? (hold?.seats.includes(focus.id) ? 'Held for you' : `Held · ${countdown(Date.parse(inventory[focus.id].held_until!) - now)} left`) : focusStatus === 'locked' ? 'Upcoming release' : focusStatus === 'booked' ? 'Booked' : ready ? 'Available' : 'Checking availability…'}</p>
            <div className="seat-insights"><span>{focusedView['View quality']}</span><span>{focusedView['Light and glare']}</span></div>
            <button className="outline" type="button" onClick={add} disabled={!ready || (focusStatus !== 'available' && !picks.includes(focus.id)) || Boolean(hold) || busy || (picks.length >= 8 && !picks.includes(focus.id))}>{picks.includes(focus.id) ? 'Remove from selection' : 'Add this seat'}</button>
            {(focusStatus !== 'available' || conflict) && !hold && <p className="alternative">{alternatives.length ? alternatives.map(group=><button key={group[0].id} className="outline" disabled={!ready||busy} onClick={()=>suggest(group)}>Try section {group[0].section} · {group.map(s=>s.row+s.number).join(', ')}</button>) : 'No matching seats are available.'}</p>}
          </div>
          {ready && <SeatQueue seat={focus} seats={seatById} inventory={inventory} now={now} hold={hold} eventId={event.slug} onPromotion={acceptPromotion}/>}
          <div className="group">
            <div><h3>Sit together</h3><p>Find adjacent seats near this spot.</p></div>
            <div className="group-actions"><div className="seat-counts" role="group" aria-label="Group size">{[1,2,3,4,5,6,7,8].map(count => <button key={count} type="button" aria-label={count + (count === 1 ? ' seat' : ' seats')} aria-pressed={groupSize===count} onClick={()=>setGroupSize(count)}>{count}</button>)}</div>
            <button className="outline" type="button" disabled={!ready || Boolean(hold) || busy} onClick={() => suggest(bestGroup(inventory, groupSize, focus, now, seats, preferences))}>Find best seats</button></div>
            <div className="preferences"><label>Maximum per seat ({venue.currency})<input type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="Any price"/></label><label><input type="checkbox" checked={accessible} onChange={e=>setAccessible(e.target.checked)}/> Step-free demo positions only</label><label><input type="checkbox" checked={aisle} onChange={e=>setAisle(e.target.checked)}/> Include an aisle seat</label></div>
          </div>
          <div className="order">
            {receipt && <div className="receipt" role="status"><strong>Booking confirmed</strong><p>Reference {receipt.reference}</p><small>{receipt.seats.join(' · ')}</small><p><Link href="/pass">Open guest pass</Link></p></div>}
            <div className="total"><span>{picked.length ? `${picked.length} ${picked.length === 1 ? 'seat' : 'seats'} selected` : 'Your selection'}</span><strong>{money(total)}</strong></div>
            {picked.length > 0 && <ul className="tickets">{picked.map(seat => <li key={seat.id}>{seat.section} / {seat.row}{seat.number}</li>)}</ul>}
            {hold ? <>
              {promoted===hold.id&&<p className="notice" role="status">It’s your turn! Your seat is held for five minutes.</p>}
              <p className="clock"><span>Held for you</span><strong>{countdown(remaining)}</strong></p>
              <Link className="primary action" href={`/checkout?event=${event.slug}`}>{promoted===hold.id?'Claim hold & checkout':'Continue to checkout'}</Link>
              <button type="button" className="text-button cancel" disabled={busy} onClick={() => finish(true)}>Release seats</button>
            </> : <button type="button" className="primary" disabled={!ready || !restored || !picks.length || conflict || busy} onClick={reserve}>{busy ? 'Reserving…' : 'Hold seats for 5 minutes'}</button>}
            {notice && <p className="notice" role="status">{notice}</p>}
            <p className="checkout-note">Demo checkout · no payment is collected</p>
          </div>
        </motion.aside>
      </div>
    </main>
  )
}
