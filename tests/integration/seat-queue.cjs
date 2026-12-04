const assert=require('node:assert/strict')
const {createClient}=require('@supabase/supabase-js')
async function run(){
 const fans=Array.from({length:5},()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}}))
 const rpc=async(client,name,args)=>{const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message);return data}
 for(const fan of fans){const {error}=await fan.auth.signInAnonymously();if(error)throw error}
 const inventory=await rpc(fans[0],'rowwise_event_snapshot',{event_slug:'the-evening-picture'})
 const seat=inventory.seats.filter(s=>!s.booked&&!s.locked&&!s.held_until).at(-1)
 const params={seat_id:seat.id}
 const status=fan=>rpc(fan,'seat_queue_status',params)
 try{
  const hold=await rpc(fans[0],'rowwise_hold',{seat_ids:[seat.id],request_id:crypto.randomUUID()})
  const joins=await Promise.allSettled(fans.slice(1).map(f=>rpc(f,'join_seat_queue',params)))
  assert.equal(joins.filter(j=>j.status==='fulfilled').length,3)
  assert.match(joins.find(j=>j.status==='rejected').reason.message,/full/i)
  const ranked=await Promise.all(fans.slice(1).map(async fan=>({fan,...await status(fan)})))
  const [a,b,c]=ranked.filter(r=>r.position).sort((x,y)=>x.position-y.position)
  assert.deepEqual([a.position,b.position,c.position],[1,2,3])
  await rpc(c.fan,'leave_seat_queue',params)
  assert.equal((await rpc(c.fan,'join_seat_queue',params)).position,3)
  await rpc(fans[0],'rowwise_release',{hold_id:hold.id})
  const first=(await status(a.fan)).hold
  assert.ok(first);assert.equal((await status(b.fan)).position,1)
  console.log('PASS concurrent cap, FIFO release and rejoin')
  await new Promise(done=>setTimeout(done,Math.max(0,Date.parse(first.expiresAt)-Date.now())+3000))
  assert.ok((await status(b.fan)).hold);assert.equal((await status(c.fan)).position,1)
  console.log('PASS scheduled expiry handoff')
 }finally{
  for(const f of fans)await rpc(f,'leave_seat_queue',params)
  for(const f of fans){const {hold}=await status(f);if(hold)await rpc(f,'rowwise_release',{hold_id:hold.id})}
 }
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)})
