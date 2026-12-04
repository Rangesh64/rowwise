import {useId, useState} from 'react'
import {DoorOpen, Info, TrainFront, Utensils, Accessibility} from 'lucide-react'
import {entryFor, mapHeight, mapWidth, venueMapFor} from '../venue/maps'
import styles from './venue-map.module.css'

const icons = {entry: DoorOpen, help: Info, transit: TrainFront, food: Utensils, toilets: Accessibility}

function Landmark({venue, focus}: {venue: string; focus: ReturnType<typeof venueMapFor>['focus']}) {
  if (focus === 'cricket') {
    const lords = venue === 'lords'
    return <>
      {lords && <><rect className={styles.nursery} x="337" y="41" width="52" height="150" rx="10"/><text x="362" y="149">Nursery</text><path className={styles.structure} d="M296 100 Q317 112 304 136 L293 133 Q299 112 286 104Z"/></>}
      <ellipse className={styles.field} cx={lords ? 187 : 200} cy={lords ? 122 : 118} rx={lords ? 91 : 97} ry={lords ? 54 : 56}/>
      <rect className={styles.wicket} x={lords ? 182 : 173} y="115" width={lords ? 10 : 54} height={lords ? 40 : 7} rx="1" transform={lords ? 'rotate(-21 187 122)' : undefined}/>
    </>
  }
  if (focus === 'football') return <>
    <rect className={styles.field} x="101" y="76" width="198" height="86" rx="4"/>
    <path className={styles.pitchLines} d="M200 76V162 M101 96H130V142H101 M299 96H270V142H299 M101 108H111V130H101 M299 108H289V130H299"/>
    <circle className={styles.pitchLines} cx="200" cy="119" r="14"/>
  </>
  if (focus === 'arena') return <>
    <path className={styles.stage} d="M123 37H277V65Q200 82 123 65Z"/>
    <text x="200" y="55">Stage</text>
  </>
  return <>
    <path className={styles.screen} d="M82 62V42Q200 32 318 42V62 M82 50L64 72V163 M318 50L336 72V163"/>
    <text x="200" y="56">ScreenX</text>
    <path className={styles.structure} d="M63 176H337V227H63Z"/>
  </>
}

export function VenueMapOverview({venue, section, onSection}: {
  venue: string
  section: string
  onSection: (code: string) => void
}) {
  const map = venueMapFor(venue)
  const [marker, setMarker] = useState<{id: string; section: string}>()
  const active = marker?.section === section ? map.amenities.find(amenity => amenity.id === marker.id) : undefined
  const caption = useId()
  return <>
    <div className={styles.overview} role="group" aria-label="Venue sections">
      <svg className={styles.plan} viewBox={`0 0 ${mapWidth} ${mapHeight}`} aria-hidden="true">
        <Landmark venue={venue} focus={map.focus}/>
        {map.sections.map(item => <path className={styles.block} key={item.code} data-active={item.code === section} d={item.shape}/>)}
        {map.amenities.map(({id, kind, point}) => {
          const Icon = icons[kind]
          return <g className={styles.pin} key={id} data-active={id === active?.id} transform={`translate(${point.join(' ')})`}>
            <circle r="10"/><Icon x={-6} y={-6} width={12} height={12}/>
          </g>
        })}
      </svg>
      {map.sections.map(({point, code, name}) => (
        <button className={styles.section} type="button" style={{left: point[0] / mapWidth * 100 + '%', top: point[1] / mapHeight * 100 + '%'}}
          key={code} aria-label={`Section ${code}, ${name}`} aria-pressed={code === section}
          onClick={() => {onSection(code);setMarker(undefined)}}>{code}</button>
      ))}
    </div>
    <div className={styles.amenities} role="group" aria-label="Venue entrances and amenities">
      {map.amenities.map(({id, kind, label}) => {
        const Icon = icons[kind]
        return <button key={id} type="button" aria-pressed={id === active?.id} aria-controls={caption}
          onClick={() => setMarker(id === active?.id ? undefined : {id, section})}><Icon size={14} aria-hidden="true"/>{label}</button>
      })}
    </div>
    <p className={styles.mapCaption} id={caption} role="status">
      {active?.detail ?? `Section ${section} · ${entryFor(venue, section)}`}
    </p>
    {map.reference && <a className={styles.source} href={map.reference.url} target="_blank" rel="noreferrer">{map.reference.label} ↗</a>}
  </>
}
