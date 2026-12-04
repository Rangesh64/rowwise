import type { Seat } from './geometry'
import type { VenueLayout } from './layout'

type Vector = [number, number, number]
const normal = (x: number, y: number, z: number): Vector => {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// Model coordinates put the west touchline on positive X.
export const afternoonSun = normal(1, .34, .16)
export const eyeOffset = .86
export function towerPositions(kind: VenueLayout['kind']): Vector[] {
  const cricket = kind === 'cricket'
  return [-1, 1].flatMap(x => [-1, 1].map((z): Vector => [x * (cricket ? 75 : 58), cricket ? 43 : 30, z * (cricket ? 76 : 67)]))
}
export const gateFor = (section: string) => 'Gate ' + (Number(section) - 100)

function glareImpact(seat: Seat, layout: VenueLayout, night: boolean, view: Vector) {
  if (layout.kind === 'cinema') return 'Low aisle lights'
  if (layout.kind === 'arena') return 'Spotlights on stage'
  const [x, y, z] = seat.position
  if (night) {
    const visibleLamp = towerPositions(layout.kind).some(([tx, ty, tz]) =>
      dot(view, normal(tx - x, ty - y - eyeOffset, tz - z)) > Math.cos(24 * Math.PI / 180))
    return visibleLamp ? 'Floodlight near your eyeline' : 'Floodlights clear of your eyeline'
  }
  if (seat.id.startsWith('bengaluru-under-lights:')) {
    const travel = (29 - y - eyeOffset) / afternoonSun[1]
    const roofX = x + travel * afternoonSun[0], roofZ = z + travel * afternoonSun[2]
    if (Math.hypot(roofX / 85, roofZ / 90) >= 1 && Math.hypot(roofX / 101, roofZ / 106) <= 1)
      return 'In canopy shade'
  }
  return dot(view, afternoonSun) > .82 ? 'Direct afternoon sun. Bring sunglasses.' :
    dot(view, afternoonSun) > .25 ? 'Sun to one side' : 'Sun behind your seat'
}

export function sightline(seat: Seat, layout: VenueLayout, lighting: boolean) {
  const [x, y, z] = seat.position, [tx, ty, tz] = layout.target
  const height = y + eyeOffset
  const dx = tx - x, dy = ty - height, dz = tz - z
  const distance = Math.hypot(dx, dy, dz)
  const angle = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI
  const prices = layout.sections.map(section => section.price)
  const premium = (seat.price - Math.min(...prices)) / Math.max(1, Math.max(...prices) - Math.min(...prices))
  const indoor = layout.kind === 'cinema' || layout.kind === 'arena'
  const ideal = layout.kind === 'cinema' ? 22 : layout.kind === 'arena' ? 25 : layout.kind === 'cricket' ? 80 : 52
  const score = Math.max(1, Math.min(10, Math.round(10 - Math.abs(distance - ideal) / (indoor ? 11 : 17) - premium * 1.2 - Math.abs(angle) / 22)))
  const viewQuality = layout.kind === 'cinema' && Math.abs(dx) > Math.abs(dz) * .5 ? 'Angled screen view' :
    angle > 20 ? 'Looking up' : height > (indoor ? 7 : 12) ? 'Elevated panorama' : 'Close to the action'
  return {
    'Distance': distance.toFixed(1) + ' m', 'Elevation': height.toFixed(1) + ' m', 'Neck tilt': Math.round(angle) + '°',
    'Deal score': score + '/10', 'Light and glare': glareImpact(seat, layout, lighting, normal(dx, dy, dz)),
    'View quality': viewQuality, 'Nearest entry': gateFor(seat.section),
  }
}
