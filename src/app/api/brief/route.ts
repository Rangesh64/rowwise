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
        prompt:`Write two plain sentences for a stadium ticket planner about this hypothetical offer. Explain the tradeoff using only these figures. Stand: ${stand.name}. Available: ${body.available}. Offer: ${body.count} seats at INR ${body.unit} instead of INR ${stand.price}. Assume no demand forecast. No actions can be taken.`,
        options:{num_predict:100,temperature:0.2}})})
    if (!response.ok) throw new Error()
    const data = await response.json()
    if(typeof data.response !== 'string' || !data.response.trim()) throw new Error()
    return NextResponse.json({message:data.response.trim()})
  } catch {return NextResponse.json({message:'Local Ollama is unavailable. The calculated projection is still available.'},{status:503})}
}
