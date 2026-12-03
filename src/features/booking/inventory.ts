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
  let score = Infinity
  let best: Seat[] = []
  for (let index = 0; index <= seats.length - count; index++) {
    const group = seats.slice(index, index + count)
    const first = group[0]
    const last = group[group.length - 1]
    if (first.section !== last.section || first.row !== last.row ||
        group.some(seat => !isAvailable(inventory, seat.id, now))) continue
    const middle = group[Math.floor(group.length / 2)]
    const distance = Math.hypot(
      middle.position[0] - anchor.position[0], middle.position[2] - anchor.position[2],
    )
    const rank = distance + Math.abs(middle.price - anchor.price) / 80 +
      (middle.section === anchor.section ? 0 : 15)
    if (rank < score) {
      score = rank
      best = group
    }
  }
  return best
}

export function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
