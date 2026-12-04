export const example = 'Release 80% of Lower Bowl at 10:00 on 2026-12-12. Release remaining seats at 10:30. Unlock Upper Bowl at 11:00 or when Lower Bowl is 80% sold. Give 10% off the first 80% of Wave 1 from 10:00 to 10:15.'
function clock(value:string){
  const m=value.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i)
  if(!m || +m[1]>(m[3]?12:23)|| +(m[2]??0)>59)throw Error('Enter a valid release time.')
  return ((m[3]?+m[1]%12:+m[1])+(m[3]?.toLowerCase()==='pm'?12:0))*3600 + Number(m[2]??0)*60
}
const time='(\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)?)'
export function compileRule(text:string){
  const parts=text.trim().split(/[.;\n]+/).map(p=>p.trim()).filter(Boolean)
  if(!parts.length)throw Error('Enter a release instruction.')
  const base=text.match(/\d{4}-\d{2}-\d{2}/)?.[0]??'2026-12-12'
  const day=(date:string)=>{const t=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date)throw Error('Check the calendar date.');return t/1000}
  const startDay=day(base)
  const rule={date:base,share:100,first:36000,second:Infinity,upper:Infinity,threshold:Infinity,discount:0,coverage:100,offerStart:0,offerEnd:0,secondDiscount:0}
  for(const part of parts){
    const pct=[...part.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map(m=>+m[1])
    if(pct.some(n=>n>100))throw Error('Percentages must be between 0 and 100.')
    const offset=day(part.match(/\d{4}-\d{2}-\d{2}/)?.[0]??base)-startDay
    const times=[...part.matchAll(new RegExp('(?:at|from|to|until)\\s+'+time,'gi'))].map(m=>offset+clock(m[1]))
    if(/surge|markup/i.test(part)&&/remaining|wave 2/i.test(part)&&pct.length){rule.secondDiscount=-pct[0]}
    else if(/off|discount/i.test(part)&&pct.length){
      if(/remaining|wave 2/i.test(part)){rule.secondDiscount=pct[0];continue}
      rule.discount=pct[0];rule.coverage=pct[1]??100;rule.offerStart=times[0]??rule.first
      const duration=part.match(/for (\d+)\s*(minute|hour|second)/i)
      rule.offerEnd=times[1]??(duration?rule.offerStart+Number(duration[1])*({hour:3600,minute:60,second:1}[duration[2].toLowerCase()]??1):NaN)
      if(!(rule.offerEnd>rule.offerStart))throw Error('Specify the offer end time or duration.')
    }else if(/upper|floor 2/i.test(part)){rule.upper=times[0]??Infinity;rule.threshold=pct[0]??Infinity;if(!Number.isFinite(Math.min(rule.upper,rule.threshold)))throw Error('Set an upper floor release time or sold percentage.')}
    else if(/remaining|wave 2/i.test(part)&&times.length)rule.second=times[0]
    else if(/lower|floor 1/i.test(part)&&times.length){rule.share=pct[0]??100;rule.first=times[0]}
    else throw Error('Use one floor release or offer per sentence. Include its time or sales threshold.')
  }
  return rule
}
