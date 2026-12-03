'use client'

import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { venuePhotos } from './photos'

export function Gallery({ slug }: { slug: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const photos = venuePhotos[slug]
  function move(index: number) {
    const el = track.current
    if (el) el.scrollTo({ left: el.clientWidth * index, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <section className="rw-gallery" aria-label="Venue photo gallery">
    <div className="rw-section-heading"><h2>{slug === 'northline' ? 'Mumbai football grounds' : 'Venue gallery'}</h2>
      <div className="rw-pager"><button aria-label="Previous photo" disabled={!active} onClick={() => move(active - 1)}><ChevronLeft/></button>
        <span aria-live="polite">{active + 1} / {photos.length}</span><button aria-label="Next photo" disabled={active === photos.length - 1} onClick={() => move(active + 1)}><ChevronRight/></button></div></div>
    {slug === 'northline' && <p>Northline Park is fictional. These reference photographs show real grounds in the Mumbai area.</p>}
    <div ref={track} className="rw-gallery-track" tabIndex={0} onScroll={e => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
      {photos.map(photo => <figure key={photo.src}><img loading="lazy" src={photo.src} alt={photo.caption}/><figcaption><strong>{photo.caption}</strong>
        <small><a href={photo.source}>{photo.author}</a> · {photo.licenseUrl ? <a href={photo.licenseUrl}>{photo.license}</a> : photo.license}</small></figcaption></figure>)}
    </div>
  </section>
}
