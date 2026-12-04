'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import {supabase} from '../../lib/supabase'
import {queueAction,queuedSeats,type QueueState} from './gateway'
import {countdown,type Hold,type Inventory} from './inventory'
import type {Seat} from '../venue/geometry'

type Props = {eventId:string;seat:Seat;seats:Map<string,Seat>;inventory:Inventory;now:number;hold?:Hold;onPromotion:(hold:Hold)=>void}
export function SeatQueue({eventId,seat,seats,inventory,now,hold,onPromotion}:Props) {
  const [members,setMembers] = useState<{seatId:string;position:number}[]>([])
  const [state,setState] = useState<QueueState|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const heldUntil = inventory[seat.id]?.held_until
  const canJoin = !!heldUntil && Date.parse(heldUntil)>now && !hold
  const known = useRef(new Set<string>())
  const serial = useRef(0)
  const refresh = useCallback(async()=>{
    const version = ++serial.current
    if (!supabase) return
    try {
      const [rows,detail] = await Promise.all([queuedSeats(eventId),canJoin?queueAction('seat_queue_status',seat.id):null])
      if (version!==serial.current) return
      const waiting = new Set(rows.map(row=>row.seatId))
      for (const id of known.current) {
        if (!waiting.has(id)) {
          const result = await queueAction('seat_queue_status',id)
          if(version!==serial.current)return
          if(result.hold && result.hold.id!==hold?.id) onPromotion(result.hold)
        }
      }
      known.current=waiting
      setMembers(rows);setState(detail);setError('')
    } catch {if(version===serial.current)setError('Queue updates are unavailable. Please try again shortly.')}
  },[eventId,seat.id,canJoin,hold?.id,onPromotion])
  useEffect(()=>{
    setState(null);setError('')
    void refresh()
    const client=supabase
    const channel=client?.channel('seat-queue-'+eventId).on('postgres_changes',{
      event:'*',schema:'public',table:'rowwise_queue_counts',filter:'event_id=eq.'+eventId
    },()=>void refresh()).subscribe()
    const interval=setInterval(refresh,5000)
    return ()=>{serial.current++;clearInterval(interval);if(channel)void client?.removeChannel(channel)}
  },[refresh,eventId])
  async function act(id:string,join:boolean) {
    setBusy(true)
    try {
      const result=await queueAction(join?'join_seat_queue':'leave_seat_queue',id)
      if(join)known.current.add(id)
      if(result.hold)onPromotion(result.hold)
      await refresh()
    } catch {setError(join?'This queue has changed. Check availability and try again.':'Could not leave the queue. Please try again.')}
    finally{setBusy(false)}
  }
  if(!canJoin&&!members.length)return null
  return <section className="queue-panel" aria-label="Seat queue">
    {canJoin && <><strong>{state ? (state.count===3?'Queue full · 3/3':state.count+' / 3 in queue'):'Seat queue'}</strong>
    {state && <div className="queue-slots" aria-hidden="true">{[1,2,3].map(slot=><i key={slot} data-filled={slot<=state.count}/>)}</div>}
    {!members.some(m=>m.seatId===seat.id)&&<button className="outline" disabled={busy||!state||state.count>=3} onClick={()=>act(seat.id,true)}>Join queue</button>}</>}
    {members.map(row=>{
      const place=seats.get(row.seatId)
      if(!place)return null
      const wait=Math.max(0,Date.parse(inventory[row.seatId]?.held_until??'')-now)+(row.position-1)*300000
      return <div key={row.seatId}><strong>You’re #{row.position} in queue</strong><p>Section {place.section} · Row {place.row} · Seat {place.number}</p>{Number.isFinite(wait)&&<small>Estimated wait {countdown(wait)}</small>}<button className="text-button" disabled={busy} onClick={()=>act(row.seatId,false)}>Leave queue</button></div>
    })}
    {error&&<p role="status">{error}</p>}
  </section>
}
