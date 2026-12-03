import { sections, seats } from '../venue/geometry'
import { isAvailable, type Inventory } from '../booking/inventory'

export function standReport(inventory: Inventory, now: number) {
  return sections.map(section => {
    const stand = seats.filter(seat => seat.section === section.code)
    const available = stand.filter(seat => isAvailable(inventory, seat.id, now)).length
    const booked = stand.filter(seat => inventory[seat.id]?.booked).length
    return { ...section, available, booked, held: stand.length - available - booked, capacity: stand.length }
  })
}

export function projectOffer(available: number, price: number, quantity: number, discount: number) {
  const count = Math.min(available, Math.max(0, Math.floor(quantity)))
  const unit = Math.round(price * (100 - Math.max(0, Math.min(30, discount))) / 100)
  return { count, unit, gross: count * unit }
}
