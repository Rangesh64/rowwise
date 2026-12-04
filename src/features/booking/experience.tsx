'use client'

import {SeatQueue} from './seat-queue'
import {MapViewport} from './map-viewport'
import {sightline} from '../venue/sightline'
import {VenueMapOverview} from './venue-map-overview'
import mapStyles from './venue-map.module.css'
import {motion} from 'motion/react'
import {useReducedMotion} from '../../lib/use-reduced-motion'
import {Columns2,Keyboard,MapPin,RotateCcw,Heart,X} from 'lucide-react'
import Link from 'next/link'
import {Header} from '../matchday/header'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { rowLabels, type Seat } from '../venue/geometry'
import { layoutFor } from '../venue/layout'
import { venueMapFor } from '../venue/maps'
import { events, eventVenue, eventTime, formatPrice, type Event } from '../discovery/catalog'
import { supabase } from '../../lib/supabase'
import { confirmHold, guestPass, holdSeats, releaseHold, snapshot, subscribe } from './gateway'
import { bestGroup, countdown, isAvailable, type Availability, type Hold, type Inventory, type Receipt } from './inventory'

const Stadium = dynamic(() => import('../venue/stadium'), { ssr: false, loading: () => <div className="stadium-canvas scene-error">Loading the stadium…</div> })

type SeatAlert = {seat:Seat;booked:boolean}

export function BookingExperience({startingSeat, event = events[4]}: {startingSeat?: string; event?: Event}) {
  const layout = useMemo(()=>layoutFor(event),[event])
  const {seats,sections} = layout
  const venue = eventVenue(event)
  const venueMap = venueMapFor(venue.slug)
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
  const [compare,setCompare]=useState<Seat>()
  const [hovered,setHovered]=useState<Seat>()
  const [wishlist,setWishlist]=useState<string[]>([])
  const [alerts,setAlerts]=useState<SeatAlert[]>([])
  const [reveal,setReveal]=useState<{id:string}>()
  const wishlistKey = 'rowwise.wishlist.'+event.slug
  const observed = useRef(new Map<string,'held'|'available'|'booked'|'locked'>())
  const details = useRef<HTMLElement>(null)
  useEffect(()=>{
    const query = new URLSearchParams(location.search)
    const view = query.get('view')
    if (view === '3d' || view === '360') setMode(view === '3d' ? 'venue' : 'seat')
    if (query.has('finder')) document.getElementById('finder')?.scrollIntoView({block:'start'})
  },[])
  useEffect(()=>{
    function readWishlist() {
      try {
        const saved:unknown = JSON.parse(localStorage.getItem(wishlistKey) ?? '[]')
        if (Array.isArray(saved)) setWishlist([...new Set(saved.filter((id):id is string=>typeof id==='string' && seatById.has(id)))])
      } catch {}
    }
    readWishlist()
    window.addEventListener('storage',readWishlist)
    return ()=>window.removeEventListener('storage',readWishlist)
  },[wishlistKey,seatById])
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
    setHold(next);setPicks(next.seats);setFocus(place);setSection(place.section);setPromoted(next.id)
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
    const pushSeat = (seat:Availability) => {
      if (!seatById.has(seat.id)) return
      if (!availability.current[seat.id]) {void refresh();return}
      version.current++
      availability.current = {...availability.current,[seat.id]:seat}
      setInventory(availability.current)
      setNow(Date.now() + skew.current)
    }
    const stop = subscribe(refresh,event.slug,pushSeat)
    const reconnect = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', reconnect)
    window.addEventListener('online', reconnect)
    const heartbeat = window.setInterval(refresh, 12000)
    const timer = window.setInterval(() => setNow(Date.now() + skew.current), 1000)
    return () => { version.current++; document.removeEventListener('visibilitychange', reconnect); window.removeEventListener('online', reconnect); stop(); clearInterval(heartbeat); clearInterval(timer) }
  }, [refresh,event.slug,seatById])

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
  const aisles = venueMap.sections.find(item => item.code === section)?.aisles ?? []
  const status = (id: string) => inventory[id]?.locked ? 'locked' : inventory[id]?.booked ? 'booked' : isAvailable(inventory, id, now) ? 'available' : 'held'
  const holdTime = (id:string) => status(id)==='held' && !hold?.seats.includes(id)
    ? countdown(Date.parse(inventory[id].held_until!) - now) : undefined
  const hoverTime = hovered && holdTime(hovered.id)
  useEffect(()=>{
    if (!ready) return
    const tracked = new Set([...wishlist,focus.id,...(hovered ? [hovered.id] : [])])
    const currently = new Map<string,ReturnType<typeof status>>()
    const updates:SeatAlert[] = []
    for (const id of tracked) {
      const state = status(id)
      currently.set(id,state==='held' && hold?.seats.includes(id) ? 'available' : state)
      const prior = observed.current.get(id)
      const seat = seatById.get(id)
      if (seat && prior==='held' && (state==='available'||state==='booked') && !hold?.seats.includes(id)) {
        updates.push({seat,booked:state==='booked'})
      }
    }
    observed.current = currently
    if (updates.length) setAlerts(previous=>[...previous.filter(alert=>!updates.some(update=>update.seat.id===alert.seat.id)),...updates])
  },[inventory,now,ready,wishlist,focus.id,hovered,hold,seatById])

  function toggleWishlist(id:string) {
    const next = wishlist.includes(id) ? wishlist.filter(value=>value!==id) : [...wishlist,id]
    setWishlist(next)
    try {localStorage.setItem(wishlistKey,JSON.stringify(next))} catch {}
  }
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
  function chooseSection(code: string) {
    const next = seats.find(seat => seat.section === code)
    if (next && code !== section) {
      choose(next)
      setReveal(undefined)
      setHovered(undefined)
    }
  }
  const selectSeat = (seat: Seat) => {
    choose(seat)
    if (status(seat.id) === 'held' && window.matchMedia('(max-width: 768px)').matches) {
      details.current?.scrollIntoView({block:'start',behavior:reduceMotion?'instant':'smooth'})
    }
    if (ready && !hold && !busy && isAvailable(inventory,seat.id,now)) {
      setPicks(ids => ids.includes(seat.id) ? ids.filter(id => id !== seat.id) : ids.length < 8 ? [...ids,seat.id] : ids)
    }
  }
  const focusedView = sightline(focus,layout,lighting)
  const activeAlert = alerts[0]
  const replacement = activeAlert?.booked ? bestGroup(inventory,1,activeAlert.seat,now,seats,preferences)[0] : activeAlert?.seat
  const canJump = replacement && ready && !hold && !busy && isAvailable(inventory,replacement.id,now)
  function jumpTo(seat:Seat,replaceId?:string) {
    choose(seat)
    setReveal({id:seat.id})
    setPicks(previous=>{
      const available = previous.filter(id=>id!==replaceId && isAvailable(inventory,id,now))
      if (available.includes(seat.id)) return available
      return available.length < 8 ? [...available,seat.id] : [seat.id]
    })
    setAlerts(previous=>previous.slice(1))
    window.requestAnimationFrame(()=>{
      if (mode==='map') document.getElementById('seat-'+seat.id)?.focus({preventScroll:true})
      document.querySelector(mode==='map'?'.seat-map':'.scene')?.scrollIntoView({block:'start',behavior:reduceMotion?'instant':'smooth'})
    })
  }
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
      if(e.key==='Escape'){setShortcuts(false);setMode('map');setCompare(undefined);setHovered(undefined)}
    }}>
      <Header/>
      <div className="event">
        <div><p className="eyebrow">{venue.name} / {event.category}</p><h1>{event.title}</h1></div>
        <p className="event-meta"><strong>{eventTime(event)}</strong><br/>Demo event · {venue.city}</p>
      </div>

      <div className="workspace">
        <div className="venue-column">
          <div className="view-bar" aria-label="Seat viewport">{(['map','venue','seat'] as const).map((key,i)=><button key={key} type="button" aria-pressed={mode===key} onClick={()=>{setMode(key);setHovered(undefined);setReveal(undefined)}}>{mode===key && !reduceMotion && <motion.span className="active-pill" layoutId="venue-view" transition={{type:'spring',stiffness:430,damping:34}}/>}<span>{['2D Map','3D Venue','360° View'][i]}</span></button>)}<button aria-label="Reset view" onClick={()=>{setReveal(undefined);setResetKey(n=>n+1)}}><RotateCcw size={16}/></button></div>
          {mode!=='map' && <>
          <section className="scene" aria-label="Interactive 3D stadium" ref={scene}>
            <Stadium venueSlug={venue.slug} lighting={lighting} layout={layout} resetKey={resetKey} selected={focus} picks={picks} viewpoint={viewpoint} seatStatus={status} onPick={selectSeat} onHover={setHovered} holdTime={holdTime} wishlist={wishlist} reveal={reveal}/>
          </section>
          {outdoor && <div className="viewport-lighting">{lightSwitch}</div>}
          {viewpoint && <dl className="metrics">{Object.entries(sightline(focus,layout,lighting)).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}</>}
          <p className="simulation-note">Illustrative layout, not an official venue seat map. All events and payments are demonstrations.</p>
          {mode==='map' && <section className="seat-map" aria-label="Seat map">
            <div className="section-controls">
              <label htmlFor="section">Section</label>
              <select id="section" value={section} onChange={event => chooseSection(event.target.value)}>{sections.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select>
            </div>
            <VenueMapOverview venue={venue.slug} section={section} onSection={chooseSection}/>
            <div className="map-heading"><span>{layout.kind==='cinema'?'ScreenX':layout.kind==='arena'?'Stage':layout.kind==='football'?'Pitch':'Wicket'} ahead</span><span>{money(selectedSection.price)} / seat</span></div>
            <div className={mapStyles.seating} data-venue={venue.slug}>
            <p className={mapStyles.hint}>Drag to see the full row. Use arrow keys to move between seats.</p>
            <MapViewport section={section} reset={resetKey} reveal={reveal}><div className={`rows ${mapStyles.rows}`} onPointerLeave={()=>setHovered(undefined)}>
              {rowLabels.map((row,index) => <div className={`seat-row ${mapStyles.row}`} data-crossway={rowLabels[index-1] === venueMap.tierAfter && index > 0} key={row}><span>{row}</span>{activeSeats.filter(seat => seat.row === row).map(seat =>
                <button key={seat.id} id={`seat-${seat.id}`} type="button" data-aisle={aisles.includes(seat.number)} tabIndex={focus.id === seat.id ? 0 : -1} onKeyDown={event => moveSeat(event, seat)} className={`seat ${status(seat.id)}${picks.includes(seat.id) ? ' picked' : ''}`}
                  aria-label={`Section ${seat.section}, row ${seat.row}, seat ${seat.number}, ${status(seat.id)}`}
                  aria-pressed={picks.includes(seat.id)} onPointerEnter={event=>{if(event.pointerType==='mouse')setHovered(seat)}} onClick={() => selectSeat(seat)}>{seat.number}{wishlist.includes(seat.id) && <Heart className="seat-heart" size={10} fill="currentColor" aria-hidden="true"/>}</button>)}</div>)}
            </div>
            </MapViewport>
            </div>
            <div className="legend"><span><i/>Available</span><span><i/>Held</span><span><i/>Booked</span><span><i/>Selected</span><span><i/>Upcoming wave</span></div>
          </section>}
          {hoverTime && hovered && <p className="hover-hold"><strong>Section {hovered.section}, seat {hovered.row}{hovered.number} · Held · {hoverTime} left</strong><span>Releases automatically in {hoverTime} if not booked.</span></p>}
          <div className="utility-dock">
            <button aria-pressed={!!compare} onClick={()=>setCompare(compare?undefined:focus)}><Columns2/><span>{compare?'Close comparison':'Compare 2 seats'}<small>{compare?'Choose your second seat':'Compare views and prices'}</small></span></button>
            <Link href={`/event/${event.slug}/plan?seat=${encodeURIComponent(focus.id)}`}><MapPin/><span>Plan My Night<small>Travel and dining from your entry gate</small></span></Link>
            <button aria-expanded={shortcuts} onClick={()=>setShortcuts(!shortcuts)}><Keyboard/><span>Keyboard shortcuts<small>Press ? for keys</small></span></button>
          </div>
          {shortcuts&&<p className="key-guide">Arrow keys move between seats. Enter selects, V previews and F finds a group. Escape closes the preview.</p>}
          {compare && <section className="compare-panel"><h2>Compare seats</h2><p>Choose a second seat on the map.</p>{outdoor && lightSwitch}<div className="comparison">{[compare,focus].map((seat,i)=><article key={i}><strong>{seat.section} / {seat.row}{seat.number}</strong><div className="mini-scene"><Stadium selected={seat} picks={[]} viewpoint layout={layout} venueSlug={venue.slug} lighting={lighting} onPick={()=>{}} seatStatus={status}/></div>{Object.entries(sightline(seat,layout,lighting)).map(([k,v])=><p key={k}>{k} · {v}</p>)}</article>)}</div></section>}
        </div>

        <aside ref={details} className="booking" aria-label="Booking details">
          <div className="booking-top">
            <p className="eyebrow">SECTION {focus.section} / {selectedSection.name}</p>
            <div className="seat-title"><h2>Seat {focus.row}{focus.number}</h2><strong>{money(focus.price)}</strong></div>
            <p className="seat-state" data-status={focusStatus}>{focusStatus === 'held' ? (hold?.seats.includes(focus.id) ? 'Held for you' : `Held · ${countdown(Date.parse(inventory[focus.id].held_until!) - now)} left`) : focusStatus === 'locked' ? 'Upcoming release' : focusStatus === 'booked' ? 'Booked' : ready ? 'Available' : 'Checking availability…'}</p>
            {holdTime(focus.id) && <p className="hold-release">Releases automatically in {holdTime(focus.id)} if not booked.</p>}
            {(holdTime(focus.id) || wishlist.includes(focus.id)) && <button className="outline wishlist-toggle" type="button" aria-pressed={wishlist.includes(focus.id)} onClick={()=>toggleWishlist(focus.id)}><Heart size={17} fill={wishlist.includes(focus.id)?'currentColor':'none'}/>{wishlist.includes(focus.id)?'Remove from Wishlist':'Add to Wishlist'}</button>}
            <div className="seat-insights"><span>{focusedView['View quality']}</span><span>{focusedView['Light and glare']}</span></div>
            <button className="outline" type="button" onClick={add} disabled={!ready || (focusStatus !== 'available' && !picks.includes(focus.id)) || Boolean(hold) || busy || (picks.length >= 8 && !picks.includes(focus.id))}>{picks.includes(focus.id) ? 'Remove from selection' : 'Add this seat'}</button>
            {(focusStatus !== 'available' || conflict) && !hold && <p className="alternative">{alternatives.length ? alternatives.map(group=><button key={group[0].id} className="outline" disabled={!ready||busy} onClick={()=>suggest(group)}>Try section {group[0].section} · {group.map(s=>s.row+s.number).join(', ')}</button>) : 'No matching seats are available.'}</p>}
          </div>
          {ready && <SeatQueue seat={focus} seats={seatById} inventory={inventory} now={now} hold={hold} eventId={event.slug} onPromotion={acceptPromotion}/>}
          {wishlist.length>0 && <section className="wishlist" aria-label="Wishlisted seats"><h3>Wishlisted seats</h3><ul>{wishlist.map(id=>{
            const seat = seatById.get(id)!
            const time = holdTime(id)
            return <li key={id}><button type="button" className="wishlist-seat" onClick={()=>{choose(seat);setReveal({id})}}>{seat.section} / {seat.row}{seat.number} · {!ready?'Checking':time?time+' left':status(id)==='held'?'Held for you':status(id)==='booked'?'Booked':status(id)==='locked'?'Upcoming':'Available'}</button><button type="button" className="icon-button" aria-label={`Remove section ${seat.section} seat ${seat.row}${seat.number} from wishlist`} onClick={()=>toggleWishlist(id)}><X size={15}/></button></li>
          })}</ul></section>}
          <div className="group" id="finder">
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
        </aside>
      </div>
      {picks.length>0 && !hold && <div className="mobile-hold" aria-label="Selection actions"><strong>{picks.length} {picks.length===1?'seat':'seats'} · {money(total)}</strong><button className="primary" disabled={!ready||!restored||conflict||busy} onClick={reserve}>{busy?'Holding…':'Hold for 5m'}</button></div>}
      {activeAlert && <motion.section key={activeAlert.seat.id+String(activeAlert.booked)} className="seat-alert" initial={reduceMotion?false:{opacity:0,y:-8}} animate={{opacity:1,y:0}}>
        <div role="status"><strong>{activeAlert.booked?`Sorry, section ${activeAlert.seat.section}, seat ${activeAlert.seat.row}${activeAlert.seat.number} was just booked by someone else.`:`Good news! Section ${activeAlert.seat.section}, seat ${activeAlert.seat.row}${activeAlert.seat.number} is now available.`}</strong>
        {activeAlert.booked && replacement && <p>Next best seat with a similar view: section {replacement.section}, seat {replacement.row}{replacement.number} ({money(replacement.price)}).</p>}</div>
        <div>{replacement && <button className="primary" disabled={!canJump} onClick={()=>jumpTo(replacement,activeAlert.booked?activeAlert.seat.id:undefined)}>{activeAlert.booked?'Jump to Seat':'Select Seat'}</button>}<button className="icon-button" type="button" aria-label="Dismiss seat update" onClick={()=>setAlerts(previous=>previous.slice(1))}><X size={18}/></button></div>
      </motion.section>}
    </main>
  )
}
