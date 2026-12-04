'use client'
import {useState,useEffect,useMemo} from 'react'
import {Clock3, Layers3, Users} from 'lucide-react'
import Link from 'next/link'
import {Header} from '../matchday/header'
import {layoutFor} from '../venue/layout'
import {events,formatPrice} from '../discovery/catalog'
import {compileRule, example} from './rules'
const layout=layoutFor(events[0])
const inventory=layout.seats.slice().sort((a,b)=>a.rowIndex-b.rowIndex||a.number-b.number)

type Rush={at:number;count:number}
export function Simulation(){
  const [instruction,write]=useState(example),[rule,apply]=useState(()=>compileRule(example)),[error,report]=useState(''),[time,seek]=useState(36000),[playing,play]=useState(false),[speed,setSpeed]=useState(1),[rush,buy]=useState<Rush[]>([])
  const [section,setSection]=useState('')
  const seats=useMemo(()=>section?inventory.filter(s=>s.section===section):inventory,[section])
  const half=seats.length/2
  const first=Math.floor(half*rule.share/100)
  const end=Math.max(...[rule.first,rule.second,rule.upper,rule.offerEnd].filter(Number.isFinite))+1800
  useEffect(()=>{if(!playing)return;const tick=setInterval(()=>seek(t=>Math.min(end,t+speed)),1000);return()=>clearInterval(tick)},[playing,speed,end])
  const stamp=(t:number)=>new Date(Date.parse(rule.date+'T00:00:00Z')+t*1000).toISOString().slice(5,19).replace('T',' ')
  const state=useMemo(()=>{
    const sold=new Map<number,number>(),log:{at:number;text:string}[]=[]
    const open=(i:number,t:number)=>i<first?t>=rule.first:i<half?t>=rule.second:t>=rule.upper||sold.size>=Math.ceil(half*rule.threshold/100)
    const discount=(i:number,t:number)=>i<Math.floor(first*rule.coverage/100)&&t>=rule.offerStart&&t<rule.offerEnd?rule.discount:i>=first&&i<half?rule.secondDiscount:0
    for(const wave of rush.filter(r=>r.at<=time).sort((a,b)=>a.at-b.at)){
      let count=0
      for(let i=0;i<seats.length&&count<wave.count;i++)if(!sold.has(i)&&open(i,wave.at)){sold.set(i,Math.round(seats[i].price*(1-discount(i,wave.at)/100)));count++}
      log.push({at:wave.at,text:count+' demo tickets sold'})
    }
    for(const [at,text] of [[rule.first,'Lower bowl wave released'],[rule.second,'Remaining lower seats released'],[rule.upper,'Upper bowl scheduled release'],[rule.offerStart,'Flash offer started'],[rule.offerEnd,'Flash offer expired']] as const)if(at<=time&&(rule.discount||!text.startsWith('Flash')))log.push({at,text})
    return {sold,log:log.sort((a,b)=>b.at-a.at),cells:seats.map((s,i)=>({s,open:open(i,time),discount:discount(i,time),sold:sold.has(i)}))}
  },[rule,time,rush,first,seats,half])
  const clockInput=(seconds:number)=>new Date(seconds*1000).toISOString().slice(11,16)
  function activate(next:typeof rule,text:string) {
    apply(next);write(text);seek(next.first);buy([]);play(false);report('')
  }
  function preset(text:string){activate(compileRule(text),text)}
  function configure(patch:Partial<typeof rule>) {
    const next={...rule,...patch}
    const dateAt=(seconds:number)=>new Date(Date.parse(next.date+'T00:00:00Z')+seconds*1000).toISOString().slice(0,10)
    const timeClause=(seconds:number)=>clockInput(seconds)+' on '+dateAt(seconds)
    const sentences=[`Release ${next.share}% of Lower Bowl at ${timeClause(next.first)}.`]
    if(Number.isFinite(next.second))sentences.push(`Release remaining seats at ${timeClause(next.second)}.`)
    sentences.push('Unlock Upper Bowl'+(Number.isFinite(next.upper)?' at '+timeClause(next.upper):'')+(Number.isFinite(next.threshold)?' when Lower Bowl is '+next.threshold+'% sold':'')+'.')
    if(next.discount)sentences.push(`Give ${next.discount}% off the first ${next.coverage}% of Wave 1 from ${clockInput(next.offerStart)} for ${Math.round((next.offerEnd-next.offerStart)/60)} minutes.`)
    if(next.secondDiscount>0)sentences.push(`Give ${next.secondDiscount}% off Wave 2.`)
    if(next.secondDiscount<0)sentences.push(`Add a ${-next.secondDiscount}% markup to Wave 2.`)
    activate(next,sentences.join(' '))
  }
  const formPresets=[
    ['80/20 Flash Drop',example],
    ['Early Bird + Surge','Release 50% of Lower Bowl at 10:00 on 2026-12-12. Release remaining seats at 10:45. Unlock Upper Bowl when Lower Bowl is 90% sold. Give 20% off Wave 1 from 10:00 for 30 minutes. Add a 15% markup to Wave 2.'],
    ['Floor-by-Floor Unlock','Release 100% of Lower Bowl at 10:00 on 2026-12-12. Unlock Upper Bowl when Lower Bowl is 75% sold.']
  ]
  return <main className="shell studio"><Header/>
    <header className="studio-heading"><div><p className="eyebrow">Organizer studio</p><h1>Ticket release builder</h1><p>{events[0].title} · Demo inventory</p></div><Link href="/organizer/report">View stand report</Link></header>
    <div className="preset-row">{formPresets.map(([label,text])=><button key={label} onClick={()=>preset(text)}>{label}</button>)}</div>
    <div className="release-layout"><section className="release-builder"><h2><Layers3/> Build a release</h2>
      <fieldset><legend>1. Pick your stand</legend><select aria-label="Stand" value={section} onChange={e=>{setSection(e.target.value);buy([])}}><option value="">All stands</option>{layout.sections.map(s=><option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}</select></fieldset>
      <fieldset><legend>2. Split the lower bowl</legend><label>First wave <strong>{rule.share}%</strong><input type="range" min="1" max="100" value={rule.share} onChange={e=>configure({share:+e.target.value,second:Number.isFinite(rule.second)?rule.second:rule.first+1800})}/></label><p>{100-rule.share}% remaining{Number.isFinite(rule.second)?' at '+clockInput(rule.second):''}</p></fieldset>
      <fieldset><legend>3. Set a flash offer</legend><div className="step-pair"><label>Discount (%)<input type="number" min="0" max="100" value={rule.discount} onChange={e=>configure({discount:Math.min(100,Math.max(0,+e.target.value)),offerStart:rule.first,offerEnd:rule.first+Math.max(900,rule.offerEnd-rule.offerStart)})}/></label><label>Minutes<input type="number" min="1" max="240" value={Math.round((rule.offerEnd-rule.offerStart)/60)} onChange={e=>configure({offerStart:rule.first,offerEnd:rule.first+60*Math.min(240,Math.max(1,+e.target.value))})}/></label></div></fieldset>
      <fieldset><legend>4. Open the upper bowl</legend><label>Release trigger<select value={Number.isFinite(rule.upper)?Number.isFinite(rule.threshold)?'either':'time':'sales'} onChange={e=>configure({upper:e.target.value==='sales'?Infinity:rule.first+3600,threshold:e.target.value==='time'?Infinity:80})}><option value="either">Time or sales target</option><option value="time">At a set time</option><option value="sales">When enough seats sell</option></select></label>
      {Number.isFinite(rule.upper)&&<label>Date and time (IST)<input type="datetime-local" value={new Date(Date.parse(rule.date+'T00:00:00Z')+rule.upper*1000).toISOString().slice(0,16)} onChange={e=>{const t=(Date.parse(e.target.value+'Z')-Date.parse(rule.date+'T00:00:00Z'))/1000;if(Number.isFinite(t)&&t>=rule.first)configure({upper:t})}}/></label>}
      {Number.isFinite(rule.threshold)&&<label>Lower bowl sold (%)<input type="number" min="1" max="100" value={rule.threshold} onChange={e=>configure({threshold:Math.max(1,Math.min(100,+e.target.value))})}/></label>}</fieldset>
    </section><section className="studio-map"><p className="eyebrow">Buyer preview</p><h2>Seats on sale</h2>
    <dl className="studio-kpis"><div><dt>Available</dt><dd>{state.cells.filter(c=>c.open&&!c.sold).length}</dd></div><div><dt>Tickets sold</dt><dd>{state.sold.size}</dd></div><div><dt>Revenue</dt><dd>{formatPrice([...state.sold.values()].reduce((a,b)=>a+b,0))}</dd></div></dl>
    <div className="heat-key">{['Available','Upcoming','Offer','Sold'].map(x=><span key={x}>{x}</span>)}</div>
    {[0,1].map(f=><section className="floor-preview" key={f}><h3>{f?'Upper bowl':'Lower bowl'}</h3><div className="stand-previews">{layout.sections.filter(s=>!section||section===s.code).map(s=><div className="stand-preview" key={s.code}><small>{s.code}</small><div className="heatmap">{state.cells.slice(f*half,(f+1)*half).filter(c=>c.s.section===s.code).sort((a,b)=>a.s.rowIndex-b.s.rowIndex||a.s.number-b.s.number).map(c=><i key={c.s.id} title={c.s.id+' · '+(c.sold?'Sold':!c.open?'Upcoming':c.discount>0?c.discount+'% off':c.discount<0?-c.discount+'% markup':'Available')} className={c.sold?'sold':!c.open?'closed':c.discount>0?'discount':''}/>)}</div></div>)}</div></section>)}
    {rule.discount>0&&time>=rule.offerStart&&time<rule.offerEnd&&<strong className="promo">{rule.discount}% off · {Math.ceil((rule.offerEnd-time)/60)} min left</strong>}
    <div className="studio-controls"><label htmlFor="timeline"><Clock3 size={16}/> Preview time · IST</label><strong>{stamp(time)}</strong><input id="timeline" type="range" min={Math.max(0,rule.first-900)} max={end} value={time} onChange={e=>seek(+e.target.value)}/><div className="studio-buttons"><button onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button><select aria-label="Clock speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[1,30,300].map(n=><option key={n} value={n}>{n}×</option>)}</select><button className="rush" onClick={()=>buy(r=>[...r,{at:time,count:64}])}><Users size={16}/> Simulate buyer rush</button></div></div>
    </section></div>
    <details className="studio-rule"><summary>Write release instructions</summary><textarea aria-label="Release instructions" value={instruction} onChange={e=>write(e.target.value)}/><button className="primary" onClick={async()=>{try{const response=await fetch('/api/release-rule',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({instruction})});const data=await response.json();if(!response.ok)throw Error(data.error);preset(data.instruction);report('Schedule applied.')}catch(e){report((e as Error).message)}}}>Apply schedule</button><p role="status">{error}</p></details>
    <details className="studio-rule"><summary>Release log</summary><ol className="studio-log">{state.log.map((l,i)=><li key={i}>{stamp(l.at)} · {l.text}</li>)}</ol></details></main>
}
