import {NextResponse} from 'next/server'
import {compileRule,example} from '../../../features/organizer/rules'
export async function POST(request:Request){
  const input=await request.json().catch(()=>null)
  if(typeof input?.instruction!=='string'||input.instruction.length>2000)return NextResponse.json({error:'Enter a shorter release instruction.'},{status:400})
  const endpoint=process.env.OLLAMA_URL
  if(endpoint&&!process.env.VERCEL){
    try{
      const response=await fetch(new URL('/api/generate',endpoint),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL||'llama3.2:3b',stream:false,prompt:'Normalize the instruction to the sentence structure below. Preserve all numbers, dates, scopes and conditions. Return only the sentences. Example: '+example+' Instruction: '+input.instruction}),signal:AbortSignal.timeout(4500)})
      if(response.ok){const data=await response.json();compileRule(data.response);return NextResponse.json({instruction:data.response})}
    }catch{}
  }
  try{compileRule(input.instruction);return NextResponse.json({instruction:input.instruction})}catch(e){return NextResponse.json({error:(e as Error).message},{status:422})}
}
