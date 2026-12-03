import {NextResponse} from 'next/server'
import {getEvent} from '../../../features/discovery/catalog'
import {vibes} from '../../../features/concierge/dining'
import {buildItinerary, travelModes, type PlanInput} from '../../../features/concierge/itinerary'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const data = await request.json().catch(() => null)
  if (!data || typeof data !== 'object') return NextResponse.json({error:'Invalid request.'},{status:400})
  const event = getEvent(data.event)
  if (!event) return NextResponse.json({error:'Unknown event.'},{status:404})
  for (const [key,limit] of Object.entries({origin:120,preference:160,seat:100,dining:80})) {
    if (data[key] !== undefined && (typeof data[key] !== 'string' || data[key].length > limit)) {
      return NextResponse.json({error:'Check your itinerary details.'},{status:400})
    }
  }
  const minutes = data.journeyMinutes ?? 45
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) return NextResponse.json({error:'Travel time must be between 1 and 720 minutes.'},{status:400})
  const input: PlanInput = {
    origin:data.origin ?? '', preference:data.preference ?? '', seat:data.seat ?? '', dining:data.dining ?? '',
    mode:travelModes.includes(data.mode) ? data.mode : 'Transit', vibe:vibes.includes(data.vibe) ? data.vibe : 'Friends', journeyMinutes:minutes,
  }
  const itinerary = buildItinerary(event,input)
  const endpoint = process.env.OLLAMA_URL || (!process.env.VERCEL && process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:11434' : '')
  if (endpoint && itinerary.available.length && !input.dining) {
    try {
      const url = new URL('/api/generate',endpoint)
      if (process.env.VERCEL && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)) return NextResponse.json({itinerary})
      const response = await fetch(url,{
        method:'POST', headers:{'content-type':'application/json',...(process.env.OLLAMA_TOKEN ? {authorization:`Bearer ${process.env.OLLAMA_TOKEN}`} : {})},
        body:JSON.stringify({model:process.env.OLLAMA_MODEL || 'llama3.2:3b',stream:false,options:{temperature:0,num_predict:50},
          format:{type:'object',properties:{dining:{type:'string',enum:itinerary.available.map(spot => spot.id)}},required:['dining']},
          prompt:`Choose the best open restaurant for this group from the supplied options. Return only the chosen dining id as JSON. Group: ${JSON.stringify(input.vibe)}. Preferences: ${JSON.stringify(input.preference)}. Options: ${JSON.stringify(itinerary.available)}`}),
        signal:AbortSignal.timeout(3500), cache:'no-store',
      })
      if (response.ok) {
        const selection = JSON.parse((await response.json()).response)
        if (itinerary.available.some(spot => spot.id === selection.dining)) return NextResponse.json({itinerary:buildItinerary(event,{...input,dining:selection.dining})})
      }
    } catch {}
  }
  return NextResponse.json({itinerary})
}
