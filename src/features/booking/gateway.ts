import { supabase } from '../../lib/supabase'
import { seats } from '../venue/geometry'
import { HOLD_MS, isAvailable, type Availability, type Hold, type Inventory, type Receipt } from './inventory'

const storageKey = 'rowwise.northline.v1'
type Demo = { inventory: Inventory; holds: Record<string, Hold>; receipts: Record<string, Receipt> }
let sessionRequest: Promise<void> | undefined

function readDemo(): Demo {
  const value = localStorage.getItem(storageKey)
  if (value) return JSON.parse(value)
  const inventory: Inventory = {}
  seats.forEach((seat, i) => {
    if (i % 13 === 3 || i % 19 === 5) inventory[seat.id] = { id: seat.id, booked: true, held_until: null }
  })
  return { inventory, holds: {}, receipts: {} }
}

async function updateDemo<T>(action: (state: Demo) => T) {
  const update = () => {
    const state = readDemo()
    const result = action(state)
    localStorage.setItem(storageKey, JSON.stringify(state))
    return result
  }
  if (navigator.locks) return navigator.locks.request(storageKey, update)
  return update()
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const client = supabase
  if (!client) throw new Error('Booking service unavailable.')
  sessionRequest ??= (async () => {
    const { data, error } = await client.auth.getSession()
    if (error) throw error
    if (!data.session) {
      const result = await client.auth.signInAnonymously()
      if (result.error) throw result.error
    }
  })().finally(() => { sessionRequest = undefined })
  await sessionRequest
  const { data, error } = await client.rpc(name, args)
  if (error) throw new Error(error.message)
  return data as T
}

export async function snapshot(eventId?: string): Promise<{ inventory: Inventory; now: number }> {
  if (!supabase) {if(eventId && eventId!=='northline-derby') throw new Error('Connect the booking database to load this event.');return { inventory: readDemo().inventory, now: Date.now() }}
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 9000)
  let result
  try { result = await supabase.rpc(eventId ? 'rowwise_event_snapshot' : 'rowwise_snapshot', eventId ? {event_slug:eventId}:undefined).abortSignal(controller.signal) }
  finally { clearTimeout(timer) }
  if (result.error) throw new Error(result.error.message)
  const data = result.data as { seats: Availability[]; now: string }
  return { inventory: Object.fromEntries(data.seats.map(seat => [seat.id, seat])), now: Date.parse(data.now) }
}

export function subscribe(refresh: () => void, eventId?: string, onUpdate?: (seat: Availability) => void) {
  if (!supabase) {
    const onStorage = (event: StorageEvent) => { if (event.key === storageKey) refresh() }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }
  const client = supabase
  const channel = client.channel('rowwise-availability:'+ (eventId ?? 'all'))
    .on('postgres_changes', {event:'UPDATE',schema:'public',table:'rowwise_inventory',...(eventId ? {filter:'event_id=eq.'+eventId} : {})}, payload=>{
      if (onUpdate) onUpdate(payload.new as Availability)
      else refresh()
    })
    .subscribe(status => { if (status === 'SUBSCRIBED') refresh() })
  return () => { void client.removeChannel(channel) }
}

export async function holdSeats(ids: string[], requestId: string): Promise<Hold> {
  if (supabase) return rpc('rowwise_hold', { seat_ids: ids, request_id: requestId })
  return updateDemo(state => {
    const previous = state.holds[requestId]
    if (previous && Date.parse(previous.expiresAt) > Date.now()) return previous
    if (ids.some(id => !isAvailable(state.inventory, id, Date.now()))) throw new Error('A seat was just taken.')
    const expiresAt = new Date(Date.now() + HOLD_MS).toISOString()
    const hold = { id: requestId, seats: ids, expiresAt,eventId:'northline-derby',total:seats.filter(s=>ids.includes(s.id)).reduce((v,s)=>v+s.price,0) }
    state.holds[hold.id] = hold
    for (const id of ids) state.inventory[id] = { id, held_until: expiresAt, booked: false }
    return hold
  })
}

export async function confirmHold(hold: Hold): Promise<Receipt> {
  if (supabase) return rpc('rowwise_confirm', { hold_id: hold.id })
  return updateDemo(state => {
    if (state.receipts[hold.id]) return state.receipts[hold.id]
    const entry = state.holds[hold.id]
    if (!entry || Date.parse(entry.expiresAt) <= Date.now()) throw new Error('Your seat hold expired.')
    const receipt = { reference: hold.id.slice(0, 8).toUpperCase(), seats: entry.seats,eventId:entry.eventId,total:entry.total }
    for (const id of entry.seats) state.inventory[id] = { id, held_until: null, booked: true }
    state.receipts[hold.id] = receipt
    delete state.holds[hold.id]
    return receipt
  })
}

export async function releaseHold(hold: Hold) {
  if (supabase) return rpc('rowwise_release', { hold_id: hold.id })
  return updateDemo(state => {
    const entry = state.holds[hold.id]
    if (!entry) return
    if (Date.parse(entry.expiresAt) > Date.now()) {
      for (const id of entry.seats) state.inventory[id] = { id, held_until: null, booked: false }
    }
    delete state.holds[hold.id]
  })
}

export async function guestPass(): Promise<{guest: string; hold: Hold | null; receipts: Receipt[]}> {
  if (!supabase) {
    const state = readDemo()
    return { guest: 'Local guest', receipts: Object.values(state.receipts).reverse(), hold: Object.values(state.holds).find(h=>Date.parse(h.expiresAt)>Date.now())??null }
  }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!data.session) return {guest: 'New guest', receipts: [], hold: null}
  const pass = await rpc<{hold: Hold | null; receipts: Receipt[]}>('rowwise_guest_pass')
  return {...pass, guest: 'Guest ' + data.session.user.id.slice(0, 6).toUpperCase()}
}

export type QueueState = { count: number; position: number | null; hold: Hold | null }
export function queueAction(action: 'seat_queue_status' | 'join_seat_queue' | 'leave_seat_queue' | 'promote_next_in_queue', seatId: string) {
  return rpc<QueueState>(action, {seat_id: seatId})
}
export async function queuedSeats(eventId: string) {
  if (!(await supabase?.auth.getSession())?.data.session) return []
  return rpc<{seatId:string;position:number}[]>('seat_queue_membership', {event_slug:eventId})
}
