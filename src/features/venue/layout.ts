import { seats as northlineSeats, sections as northlineSections, type Seat } from './geometry'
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
    if(indoor) position=[(s-1)*24+(n-7.5)*1.35,1+r*.65,12+r*2.2]
    else if(arena) position=[(s%3-1)*27+(n-7.5)*1.4,1+r*.65+(s>=3?8:0),8+r*2.3+(s>=3?24:0)]
    else position=[Math.cos(angle)*(41+r*1.65),.9+r*.75,Math.sin(angle)*(48+r*1.65)]
    const row=String.fromCharCode(65+r)
    return {id:`${event.slug}:${section.code}-${row}-${n+1}`,section:section.code,row,rowIndex:r,number:n+1,position,price:section.price,accessible:r===0&&(n===0||n===15),aisle:n===0||n===15,block:section.code}
  })).flat())
  return {seats,sections,target:indoor?[0,8,-12]:arena?[0,2,-15]:[0,.7,0],kind:venue.kind}
}
