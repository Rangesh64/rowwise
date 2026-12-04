import { cricketBowl, seats as northlineSeats, sections as northlineSections, type Seat } from './geometry'
import { eventVenue, type Event } from '../discovery/catalog'
import { venueMapFor } from './maps'
export type Section = {code: string; name: string; price: number}
export type VenueLayout = {seats: Seat[]; sections: Section[]; target: [number,number,number]; kind: 'football'|'cricket'|'cinema'|'arena'; venue: string}
export function layoutFor(event: Event): VenueLayout {
  const venue = eventVenue(event)
  const map = venueMapFor(venue.slug)
  const sectionByCode = new Map(map.sections.map(section => [section.code, section]))
  function seatBlock(seat: Seat): Seat {
    const splits = sectionByCode.get(seat.section)?.aisles ?? []
    const lane = splits.filter(after => after < seat.number).length
    const tier = map.tierAfter && seat.row > map.tierAfter ? 1 : 0
    return {
      ...seat,
      block: `${seat.section}:${tier}:${lane}`,
      aisle: seat.number === 1 || seat.number === 16 || splits.some(after => seat.number === after || seat.number === after + 1),
    }
  }
  if (venue.kind === 'football') return {seats:northlineSeats.map(seatBlock),sections:[...northlineSections],target:[0,.7,0],kind:'football',venue:venue.slug}
  const indoor = venue.kind === 'cinema'
  const arena = venue.kind === 'arena'
  const sections = map.sections.map(({code,name},i)=>({code,name,price:Math.round(event.price*(i===1 || i===4 ? 1.5:1))}))
  const seats = sections.flatMap((section,s)=>Array.from({length:8},(_,r)=>Array.from({length:16},(_,n): Seat=>{
    const angle = (s+(n-7.5)*.053)*Math.PI/4
    let position: [number,number,number]
    if(indoor) position=[(s-1)*11.3+(n-7.5)*.65,.75+r*.64,1+r*2.65]
    else if(arena) {
      const bearing = ((s%3 - 1) * 50 + (n - 7.5) * 2.8) * Math.PI / 180
      const radius = 10 + r * 2.3 + (s>=3 ? 27 : 0)
      position=[Math.sin(bearing)*radius,1+r*(s>=3?1.05:.32)+(s>=3?8:0),-15+Math.cos(bearing)*radius]
    }
    else position=cricketBowl(angle,r)
    const row=String.fromCharCode(65+r)
    return seatBlock({id:`${event.slug}:${section.code}-${row}-${n+1}`,section:section.code,row,rowIndex:r,number:n+1,position,price:section.price,accessible:r===0&&(n===0||n===15)})
  })).flat())
  return {seats,sections,target:indoor?[0,6.6,-9]:arena?[0,2,-15]:[0,.7,0],kind:venue.kind,venue:venue.slug}
}
