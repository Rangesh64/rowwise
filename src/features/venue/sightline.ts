import type {Seat} from './geometry'
import type {VenueLayout} from './layout'
export const gateFor = (section: string) => 'Gate ' + (Number(section) - 100)
export function sightline(seat:Seat, layout:VenueLayout, lighting:boolean) {
  const [x,y,z] = seat.position
  const [tx,ty,tz] = layout.target
  const height = y + 1.18
  const horizontal = Math.hypot(x-tx,z-tz)
  const distance = Math.hypot(horizontal,height-ty)
  const angle = Math.atan2(ty-height,horizontal)*180/Math.PI
  const prices = layout.sections.map(section=>section.price)
  const premium = (seat.price-Math.min(...prices))/Math.max(1,Math.max(...prices)-Math.min(...prices))
  const indoor = layout.kind==='cinema'||layout.kind==='arena'
  const score = Math.max(1, Math.min(10, Math.round(10 - Math.abs(distance-(indoor?34:45))/(indoor?13:18) - premium*1.2 - Math.abs(angle)/22)))
  return {'Distance':distance.toFixed(1)+' m','Elevation':height.toFixed(1)+' m','Neck tilt':Math.round(angle)+'°','Deal score':score+'/10','Nearest entry':gateFor(seat.section),'Sightline':lighting && layout.kind==='cricket' && x>0 ? 'Possible glare' : 'Clear in model'}
}
