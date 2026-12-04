export const vibes = ['Couples', 'Friends', 'Family', 'Solo'] as const
export type Vibe = typeof vibes[number]

type Window = {days: readonly number[]; open: number; close: number}
export type DiningSpot = {
  id: string
  venue: string
  name: string
  area: string
  description: string
  vibes: Vibe[]
  late: boolean
  source: string
  schedule: Window[]
}

const all = [0,1,2,3,4,5,6]
const weekdays = [1,2,3,4,5]
const weekend = [0,6]
const hours = (open: number, close: number, days: readonly number[] = all): Window => ({days,open,close})
const juhu = 'https://www.marriott.com/en-us/hotels/bomjw-jw-marriott-mumbai-juhu/dining/'

export const diningSpots: DiningSpot[] = [
  {id:'church-street-social',venue:'chinnaswamy',name:'Church Street SOCIAL',area:'Church Street',description:'Share small plates at a lively table in the Cobalt Building.',vibes:['Friends'],late:true,source:'https://socialoffline.in/restaurant/church-street-social/',schedule:[hours(540,1500)]},
  {id:'jw-kitchen',venue:'chinnaswamy',name:'JW Kitchen',area:'Vittal Mallya Road',description:'Settle into a hotel dining room by Cubbon Park for an à la carte supper.',vibes:['Couples','Family','Solo'],late:true,source:'https://www.marriott.com/en-us/hotels/blrjw-jw-marriott-hotel-bengaluru/dining/',schedule:[hours(360,1500)]},
  {id:'ivy-st-johns-wood',venue:'lords',name:'The Ivy St John’s Wood',area:'St John’s Wood High Street',description:'A neighbourhood brasserie with a corner terrace and a children’s menu.',vibes:['Couples','Family'],late:false,source:'https://ivycollection.com/restaurants-near-me/the-ivy-london/the-ivy-st-johns-wood/',schedule:[hours(510,1380,[1,2,3]),hours(570,1380,[4,5]),hours(570,1410,[6]),hours(570,1350,[0])]},
  {id:'lords-tavern',venue:'lords',name:'Lord’s Tavern',area:'St John’s Wood Road',description:'A cricket pub beside the ground with a cashless bar and pub kitchen.',vibes:['Friends','Solo'],late:false,source:'https://www.lords.org/lords/lord-s-experience/lord-s-tavern',schedule:[hours(660,1380,[2,3,4,5,6]),hours(720,1320,[0])]},
  {id:'versa',venue:'madison-square-garden',name:'VERSA',area:'West 35th Street',description:'A retractable-roof terrace above Midtown for dinner and skyline views.',vibes:['Couples'],late:true,source:'https://www.marriott.com/en-us/hotels/nycsg-renaissance-new-york-midtown-hotel/dining/',schedule:[hours(450,1380,[1,2,3,4]),hours(450,1440,[5,6]),hours(450,1320,[0])]},
  {id:'tick-tock',venue:'madison-square-garden',name:'Tick Tock Diner',area:'34th Street & Eighth Avenue',description:'All-day breakfast and diner booths across from Penn Station.',vibes:['Friends','Family','Solo'],late:true,source:'https://www.ticktockdinerny.com/contact',schedule:[hours(0,1440)]},
  {id:'burma-burma',venue:'phoenix-mall-of-asia',name:'Burma Burma',area:'Mall of Asia · Level 2',description:'Burmese tea and a vegetarian dinner inside the mall.',vibes:['Couples','Solo'],late:false,source:'https://burmaburma.in/bengaluru',schedule:[hours(750,960,weekdays),hours(1110,1350,weekdays),hours(720,1380,weekend)]},
  {id:'pizzaexpress',venue:'phoenix-mall-of-asia',name:'PizzaExpress',area:'Mall of Asia · Level 3',description:'Stay inside for thin-crust Romana pizzas with the table.',vibes:['Friends','Family'],late:false,source:'https://pizzaexpress.in/restaurant/moa/',schedule:[hours(660,1410)]},
  {id:'mezzo-mezzo',venue:'northline',name:'Mezzo Mezzo',area:'Juhu · Mumbai city pick',description:'European plates and sea views at JW Marriott Mumbai Juhu.',vibes:['Couples'],late:true,source:juhu,schedule:[hours(1020,1500),hours(750,960,[0])]},
  {id:'lotus-cafe',venue:'northline',name:'Lotus Cafe',area:'Juhu · Mumbai city pick',description:'A late supper of Indian and international dishes in Juhu.',vibes:['Friends','Family','Solo'],late:true,source:juhu,schedule:[hours(420,1620)]},
]

export function serviceWindow(spot: DiningSpot, instant: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US',{timeZone,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(instant)
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? ''
  const day = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(part('weekday'))
  const minute = Number(part('hour')) * 60 + Number(part('minute'))
  return spot.schedule.find(({days,open,close}) =>
    (days.includes(day) && minute >= open && minute < close) ||
    (days.includes((day + 6) % 7) && minute + 1440 < close))
}

export function servesAt(spot: DiningSpot, instant: number, timeZone: string) {
  return Boolean(serviceWindow(spot, instant, timeZone))
}
