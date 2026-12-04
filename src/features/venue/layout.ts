import { cricketBowl, seats as northlineSeats, sections as northlineSections, type Seat } from './geometry'
import { eventVenue, type Event } from '../discovery/catalog'
export type Section = {code: string; name: string; price: number}
export type VenueLayout = {seats: Seat[]; sections: Section[]; target: [number,number,number]; kind: 'football'|'cricket'|'cinema'|'arena'}
export function layoutFor(event: Event): VenueLayout {
  const venue = eventVenue(event)
  if (venue.kind === 'football') return {seats:northlineSeats,sections:[...northlineSections],target:[0,.7,0],kind:'football'}
  const indoor = venue.kind === 'cinema'
  const arena = venue.kind === 'arena'
  const names = indoor ? ['Left aisle','Centre','Right aisle'] : arena ? ['Stage left','Front centre','Stage right','Upper left','Upper centre','Upper right'] : ['West boundary','Northwest','North boundary','Northeast','East boundary','Southeast','South boundary','Southwest']
  const sections = names.map((name,i)=>({code:String(101+i),name,price:Math.round(event.price*(i===1 || i===4 ? 1.5:1))}))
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
    return {id:`${event.slug}:${section.code}-${row}-${n+1}`,section:section.code,row,rowIndex:r,number:n+1,position,price:section.price,accessible:r===0&&(n===0||n===15),aisle:n===0||n===15,block:section.code}
  })).flat())
  return {seats,sections,target:indoor?[0,6.6,-9]:arena?[0,2,-15]:[0,.7,0],kind:venue.kind}
}
