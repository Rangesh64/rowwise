import {NextResponse} from 'next/server'
import {getEvent,eventVenue} from '../../../features/discovery/catalog'
export const runtime='nodejs'
const endpoint=process.env.OLLAMA_URL
export async function POST(request:Request){
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(!body||typeof body!=='object')return NextResponse.json({error:'Invalid request.'},{status:400})
 const input=body as Record<string,unknown>,event=getEvent(String(input.event??''));if(!event)return NextResponse.json({error:'Unknown event.'},{status:404})
 if(typeof input.origin!=='string'||input.origin.length>120||typeof input.preference!=='string'||input.preference.length>160)return NextResponse.json({error:'Check your preferences.'},{status:400})
 if(!endpoint)return NextResponse.json({error:'Live itinerary generation is unavailable on this deployment. Venue details and booking remain available.'},{status:503})
 let url:URL;try{url=new URL(endpoint)}catch{return NextResponse.json({error:'Itinerary service is not configured.'},{status:503})}
 if(!['https:','http:'].includes(url.protocol)||process.env.VERCEL&&url.hostname==='localhost')return NextResponse.json({error:'Itinerary service is unavailable.'},{status:503})
 const venue=eventVenue(event)
 const prompt=`Create a concise event-night itinerary. Use only the supplied facts. Do not invent routes, travel times, gates, restaurants, hours, fares or facilities. If unknown, explicitly say to check locally. Event: ${event.title}. Venue: ${venue.name}, ${venue.city}. Start: ${event.startsAt}. Duration estimate: ${event.duration} minutes. User origin: ${input.origin||'not given'}. Preferences: ${input.preference||'none'}. Output JSON with before, during, after strings.`
 try{const response=await fetch(new URL('/api/generate',url),{method:'POST',headers:{'content-type':'application/json',...(process.env.OLLAMA_TOKEN?{authorization:`Bearer ${process.env.OLLAMA_TOKEN}`}:{})},body:JSON.stringify({model:process.env.OLLAMA_MODEL??'llama3.2:3b',prompt,stream:false,format:{type:'object',properties:{before:{type:'string'},during:{type:'string'},after:{type:'string'}},required:['before','during','after']}}),signal:AbortSignal.timeout(22000)});if(!response.ok)throw Error('Model unavailable');const data=await response.json();const result=JSON.parse(data.response);if(['before','during','after'].some(key=>typeof result[key]!=='string'||result[key].length>700))throw Error('Invalid model response');return NextResponse.json({itinerary:result,simulated:true})}catch{return NextResponse.json({error:'The itinerary service is temporarily unavailable. Booking is unaffected.'},{status:503})}
}
