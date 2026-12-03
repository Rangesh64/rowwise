'use client'
import {useState,useEffect,useMemo} from 'react'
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
  return <main className="shell studio"><Header/><section className="studio-heading"><div><p className="eyebrow">Organizer / Demo workspace</p><h1>Release studio</h1><p>{events[0].title} · Isolated inventory simulation</p></div><Link href="/organizer/report">Stand report</Link></section><div className="studio-grid"><section className="studio-map"><h2>Buyer seat preview</h2><label>Rule scope <select value={section} onChange={e=>{setSection(e.target.value);buy([])}}><option value="">All stands</option>{layout.sections.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label><p>{state.cells.filter(c=>c.open&&!c.sold).length} available · {state.sold.size} sold · {formatPrice([...state.sold.values()].reduce((a,b)=>a+b,0))} revenue</p>{[0,1].map(f=><div key={f}><h3>{f?'Upper bowl':'Lower bowl'}</h3><div className="heatmap">{state.cells.slice(f*half,(f+1)*half).map(c=><i key={c.s.id} title={c.s.id+' · '+(c.sold?'Sold':!c.open?'Upcoming':c.discount?c.discount+'% off':'Available')} className={c.sold?'sold':!c.open?'closed':c.discount?'offer':''}/>)}</div></div>)}{time>=rule.offerStart&&time<rule.offerEnd&&<strong className="promo">{rule.discount}% OFF · {rule.offerEnd-time}s remaining</strong>}</section><aside className="studio-controls"><label htmlFor="timeline">Venue clock · IST</label><strong>{stamp(time)}</strong><input id="timeline" type="range" min={Math.min(0,rule.first)} max={end} value={time} onChange={e=>seek(+e.target.value)}/><div className="studio-buttons"><button onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button><select aria-label="Clock speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[1,30,300].map(n=><option key={n} value={n}>{n}×</option>)}</select></div><button className="primary" onClick={()=>buy(r=>[...r,{at:time,count:64}])}>Simulate buyer rush</button><h2>Release log</h2><ol className="studio-log">{state.log.map((l,i)=><li key={i}>{stamp(l.at)} · {l.text}</li>)}</ol></aside></div><section className="studio-rule"><h2>Release instructions</h2><textarea aria-label="Release instructions" value={instruction} onChange={e=>write(e.target.value)}/><button className="primary" onClick={async()=>{try{const response=await fetch('/api/release-rule',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({instruction})});const data=await response.json();if(!response.ok)throw Error(data.error);const next=compileRule(data.instruction);apply(next);seek(next.first);buy([]);play(false);report('Schedule applied.')}catch(e){report((e as Error).message)}}}>Apply schedule</button><p role="status">{error}</p></section></main>
}
