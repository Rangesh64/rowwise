'use client'

import {ChevronLeft, ChevronRight, Pause, Play} from 'lucide-react'
import {motion} from 'motion/react'
import {useEffect, useRef, useState} from 'react'
import {useReducedMotion} from '../../lib/use-reduced-motion'
import {events, eventVenue} from './catalog'
import {Feature} from './feature'

const duration = 6000

export function Carousel() {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [touching, setTouching] = useState(false)
  const [focused, setFocused] = useState(false)
  const [stopped, setStopped] = useState(false)
  const start = useRef<{x:number;y:number} | null>(null)
  const reduced = useReducedMotion()
  const running = !reduced && !hovered && !touching && !focused && !stopped
  function move(change: number) {
    setIndex(current => (current + change + events.length) % events.length)
  }
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => move(1), duration)
    return () => window.clearTimeout(timer)
  }, [index, running])

  return <section className="rw-carousel" aria-label="Featured events" aria-roledescription="carousel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => {if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)}}
    onTouchStart={event => {
      if ((event.target as HTMLElement).closest('canvas')) return
      const {clientX:x,clientY:y} = event.touches[0]
      start.current = {x,y}
      setTouching(true)
    }}
    onTouchEnd={event => {
      const first = start.current
      start.current = null
      setTouching(false)
      if (!first) return
      const {clientX,clientY} = event.changedTouches[0]
      const dx = clientX - first.x
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(clientY - first.y)) move(dx > 0 ? -1 : 1)
    }}
    onTouchCancel={() => {start.current = null; setTouching(false)}}>
    <motion.div key={index} initial={reduced ? false : {opacity:.78,x:12}} animate={{opacity:1,x:0}} transition={{duration:.26}}>
      <Feature event={events[index]} carousel/>
    </motion.div>
    <div className="rw-slide-controls">
      <button type="button" aria-label="Previous event" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
      <div className="rw-slide-tabs">{events.map((event,i) => <button type="button" key={event.slug} aria-label={event.title} aria-current={index === i} onClick={() => setIndex(i)}>
        <span>{eventVenue(event).city} · {event.category}</span>
        <span className="slide-track" aria-hidden="true">{index === i && <i key={String(running)} className={running ? 'slide-progress running' : 'slide-progress'}/>}</span>
      </button>)}</div>
      <button type="button" aria-label="Next event" onClick={() => move(1)}><ChevronRight size={18}/></button>
      {!reduced && <button type="button" aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setStopped(!stopped)}>{stopped ? <Play size={16}/> : <Pause size={16}/>}</button>}
    </div>
  </section>
}
