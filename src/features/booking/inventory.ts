import { seats, type Seat } from '../venue/geometry'

export const HOLD_MS = 5 * 60 * 1000
export type Availability = { id: string; held_until: string | null; booked: boolean }
export type Inventory = Record<string, Availability>
export type Receipt = { reference: string; seats: string[] }
export type Hold = { id: string; seats: string[]; expiresAt: string }

export function isAvailable(inventory: Inventory, id: string, now: number) {
  const entry = inventory[id]
  return !entry?.booked && !(entry?.held_until && Date.parse(entry.held_until) > now)
}

export function bestGroup(inventory: Inventory, count: number, anchor: Seat, now: number): Seat[] {
  if (!Number.isInteger(count) || count < 1 || count > 8) return []
  let score = Infinity
  let best: Seat[] = []
  const consider = (group: Seat[]) => {
    if (group.length !== count || group.some(seat => !isAvailable(inventory, seat.id, now))) return
    const rank = group.reduce((sum, seat) => sum +
      Math.hypot(seat.position[0] - anchor.position[0], seat.position[2] - anchor.position[2]) +
      Math.abs(seat.price - anchor.price) / 80 + (seat.section === anchor.section ? 0 : 15), 0)
    if (rank < score) { score = rank; best = group }
  }
  for (let i = 0; i < seats.length; i++) {
    if (seats[i].number + count - 1 <= 16) consider(seats.slice(i, i + count))
  }
  if (best.length || count < 2) return best
  const front = Math.ceil(count / 2)
  const back = count - front
  for (let i = 0; i < seats.length; i++) {
    if (seats[i].row === 'H' || seats[i].number + front - 1 > 16) continue
    for (let offset = 0; offset <= front - back; offset++) {
      consider([...seats.slice(i, i + front), ...seats.slice(i + 16 + offset, i + 16 + offset + back)])
    }
  }
  return best
}

export function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
