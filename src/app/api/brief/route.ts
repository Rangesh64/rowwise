import { NextResponse } from 'next/server'
import { sections } from '../../../features/venue/geometry'

export async function POST(request: Request) {
  const url = new URL(request.url)
  const host = request.headers.get('host')
  if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return new Response(null, { status: 403 })
  if (process.env.VERCEL || !['localhost','127.0.0.1'].includes(url.hostname) ||
      request.headers.get('origin') !== url.protocol + '//' + host) {
    return NextResponse.json({message:'The briefing runs on the local workstation.'},{status:403})
  }
  const body = await request.json().catch(() => null)
  const stand = sections.find(s => s.code === body?.code)
  if (!stand || ![body.count,body.unit,body.available].every(Number.isInteger) ||
      body.available < 0 || body.available > 128 || body.count < 0 || body.count > body.available ||
      body.unit < 0 || body.unit > stand.price) return NextResponse.json({message:'Invalid offer.'},{status:400})
  try {
    const response = await fetch('http://127.0.0.1:11434/api/generate',{
      method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(45000),
      body:JSON.stringify({model:process.env.OLLAMA_MODEL || 'llama3.2:3b',stream:false,
        format:{type:'object',properties:{focus:{type:'string',enum:['capacity','discount']}},required:['focus']},
        prompt:`Select the most useful planning emphasis for this hypothetical stand offer: capacity or discount. Available: ${body.available}. Offer quantity: ${body.count}. Standard price: ${stand.price}. Offer price: ${body.unit}.`,
        options:{num_predict:40,temperature:0}})})
    if (!response.ok) throw new Error()
    const data = await response.json()
    const {focus} = JSON.parse(data.response)
    if (focus !== 'capacity' && focus !== 'discount') throw new Error()
    const message = focus === 'capacity'
      ? `If all ${body.count} offer tickets sell, ${body.available - body.count} of the currently available seats would remain.`
      : `Each offer ticket costs INR ${stand.price - body.unit} less than the standard price. Across ${body.count} tickets, that is INR ${(stand.price - body.unit) * body.count} in total discounts.`
    return NextResponse.json({message})
  } catch {return NextResponse.json({message:'Local Ollama is unavailable. The calculated projection is still available.'},{status:503})}
}
