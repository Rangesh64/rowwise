import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bestGroup,countdown,type Inventory} from '../../src/features/booking/inventory'
import {layoutFor} from '../../src/features/venue/layout'
import {events} from '../../src/features/discovery/catalog'
const seats=layoutFor(events[0]).seats
const anchor=seats[0]
const occupied=(free:string[])=>Object.fromEntries(seats.filter(s=>!free.includes(s.id)).map(s=>[s.id,{id:s.id,booked:true,held_until:null}])) as Inventory

test('five contiguous seats stay within one row and section',()=>{
 const group=bestGroup({},5,anchor,0,seats)
 assert.equal(group.length,5); assert.equal(new Set(group.map(s=>s.section+s.row)).size,1)
 assert.equal(group[4].number-group[0].number,4)
})
test('split fallback aligns two neighboring rows',()=>{
 const free=[seats[3],seats[4],seats[19],seats[20]]
 const group=bestGroup(occupied(free.map(s=>s.id)),4,anchor,0,seats)
 assert.equal(group.length,4);assert.equal(new Set(group.map(s=>s.row)).size,2)
})
test('budget and accessibility are hard constraints',()=>{
 assert.equal(bestGroup({},2,anchor,0,seats,{maxPerSeat:1}).length,0)
 const group=bestGroup({},1,anchor,0,seats,{accessible:true})
 assert.equal(group.length,1);assert.ok(group.every(s=>s.accessible))
 assert.equal(bestGroup({},3,anchor,0,seats,{accessible:true}).length,0)
})
test('aisles and section boundaries are not contiguous',()=>{
 const free=[seats[15],seats[128]]
 assert.equal(bestGroup(occupied(free.map(s=>s.id)),2,anchor,0,seats).length,0)
})
test('seat finder keeps groups on one side of the venue map aisle',()=>{
 const free=[seats[7],seats[8]]
 assert.ok(free.every(seat=>seat.aisle))
 assert.notEqual(free[0].block,free[1].block)
 assert.equal(bestGroup(occupied(free.map(seat=>seat.id)),2,anchor,0,seats).length,0)
})
test('avoid stranding one available seat when a complete group exists',()=>{
 const free=[...seats.slice(0,4),...seats.slice(16,19)]
 const group=bestGroup(occupied(free.map(s=>s.id)),3,anchor,0,seats)
 assert.equal(group[0].row,'B')
})
test('held and locked seats unavailable; expired seats recover',()=>{
 const inventory=occupied([anchor.id]);inventory[anchor.id]={id:anchor.id,booked:false,held_until:new Date(1000).toISOString()}
 assert.equal(bestGroup(inventory,1,anchor,500,seats).length,0)
 assert.equal(bestGroup(inventory,1,anchor,1001,seats).length,1)
 inventory[anchor.id].locked=true
 assert.equal(bestGroup(inventory,1,anchor,1001,seats).length,0)
 assert.equal(countdown(268000),'04:28')
})
test('different events never share seat ids and all seats have finite coordinates',()=>{
 const all=events.flatMap(event=>layoutFor(event).seats)
 assert.equal(new Set(all.map(s=>s.id)).size,all.length)
 assert.ok(all.every(s=>s.position.every(Number.isFinite)))
})
