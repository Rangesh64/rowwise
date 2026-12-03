import { seats, type Seat } from '../venue/geometry'

export const HOLD_MS = 5 * 60 * 1000
export type Availability = { id: string; held_until: string | null; booked: boolean; locked?: boolean; price?: number; event_id?: string }
export type Inventory = Record<string, Availability>
export type Receipt = { reference: string; seats: string[]; eventId?: string; total?: number }
export type Hold = { id: string; seats: string[]; expiresAt: string; eventId?: string; total?: number }

export function isAvailable(inventory: Inventory, id: string, now: number) {
  const entry = inventory[id]
  return !entry?.locked && !entry?.booked && !(entry?.held_until && Date.parse(entry.held_until) > now)
}

export type GroupPreferences = { maxPerSeat?: number; accessible?: boolean; aisle?: boolean; preferredSection?: string }
export function bestGroup(inventory: Inventory, count: number, anchor: Seat, now: number, catalog: Seat[] = seats, preferences: GroupPreferences = {}): Seat[] {
  if (!Number.isInteger(count) || count < 1 || count > 8) return []
  const eligible = (seat: Seat) => isAvailable(inventory, seat.id, now)
    && seat.price <= (preferences.maxPerSeat ?? Infinity)
    && (!preferences.accessible || seat.accessible === true)
  const rows = new Map<string, Seat[]>()
  for (const seat of catalog) {
    const key = `${seat.section}/${seat.rowIndex}/${seat.block ?? seat.section}`
    rows.set(key, [...(rows.get(key) ?? []), seat])
  }
  for (const row of rows.values()) row.sort((a,b) => a.number-b.number)
  let score = Infinity
  let best: Seat[] = []
  const consider = (group: Seat[], split: boolean) => {
    if(group.length !== count || group.some(seat => !eligible(seat))) return
    if(preferences.aisle && !group.some(seat => seat.aisle ?? (seat.number===1||seat.number===16))) return
    const selected = new Set(group.map(seat=>seat.id))
    let orphan = 0
    for (const row of rows.values()) {
      if(!row.some(seat=>selected.has(seat.id))) continue
      for(let i=0;i<row.length;i++) {
        if(selected.has(row[i].id)||!eligible(row[i])) continue
        const free=(index:number)=>Boolean(row[index] && eligible(row[index]) && !selected.has(row[index].id))
        if(!free(i-1)&&!free(i+1) && (selected.has(row[i-1]?.id)||selected.has(row[i+1]?.id))) orphan++
      }
    }
    const rank = group.reduce((sum,seat)=>sum + Math.hypot(seat.position[0]-anchor.position[0],seat.position[2]-anchor.position[2])
      + Math.abs(seat.price-anchor.price)/Math.max(1,anchor.price)*12
      + (seat.section===(preferences.preferredSection ?? anchor.section)?0:15),0)/count + orphan*30 + (split?1000:0)
    if(rank<score){score=rank;best=group}
  }
  const contiguous=(row:Seat[],start:number,size:number)=>{
    const group=row.slice(start,start+size)
    return group.length===size && group.every((seat,i)=>i===0||seat.number===group[i-1].number+1) ? group:[]
  }
  for(const row of rows.values()) for(let i=0;i<row.length;i++) consider(contiguous(row,i,count),false)
  if(best.length||count<2) return best
  const front=Math.ceil(count/2),back=count-front
  for(const row of rows.values()) {
    const first=row[0]
    const next=rows.get(`${first.section}/${first.rowIndex+1}/${first.block ?? first.section}`)
    if(!next) continue
    for(let i=0;i<row.length;i++) for(let offset=0;offset<=front-back;offset++) {
      const a=contiguous(row,i,front)
      const start=next.findIndex(seat=>seat.number===row[i].number+offset)
      const b=start>=0?contiguous(next,start,back):[]
      if(a.length===front&&b.length===back) consider([...a,...b],true)
    }
  }
  return best
}

export function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
