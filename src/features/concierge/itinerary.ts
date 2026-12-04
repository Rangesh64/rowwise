import {eventVenue, type Event} from '../discovery/catalog'
import {entryFor} from '../venue/maps'
import {layoutFor} from '../venue/layout'
import {diningSpots, servesAt, serviceWindow, type Vibe} from './dining'

export const travelModes = ['Transit', 'Cab', 'Drive'] as const
export type TravelMode = typeof travelModes[number]
export type PlanInput = {origin: string; vibe: Vibe; preference: string; seat: string; dining: string; journeyMinutes: number; mode: TravelMode}

const guides: Record<string, {transit:string; cab:string; drive:string; break:string; inside:string; egress:number}> = {
  chinnaswamy:{
    transit:'Take the Purple Line to Cubbon Park or MG Road. Follow the signed approach to your ticketed gate.',
    cab:'Set a drop-off outside the stadium traffic cordon and walk the final stretch.',
    drive:'Reserve off-site parking and check match-day road closures before driving.',
    break:'Innings break',inside:'Use the stand concourse for concessions and restrooms. Ask the stand steward for the official jersey counter before the interval rush.',egress:25},
  lords:{
    transit:'Use St John’s Wood for the Grand or Compton stands, Baker Street for Mound or Edrich, and Warwick Avenue for the Pavilion side.',
    cab:'Check match-day road restrictions and agree a drop-off outside the ground with your driver.',
    drive:'Pre-book off-site parking around St John’s Wood and walk to the ground.',
    break:'Between sessions',inside:'Use the ground map for the nearest toilets and food outlets. Visit the Lord’s Shop for official cricket souvenirs.',egress:20},
  'madison-square-garden':{
    transit:'Come through 34 St / Penn Station and follow street-level signs to the entrance on your ticket.',
    cab:'Use a Midtown drop-off near Penn Station and walk to the entrance shown on your ticket.',
    drive:'Reserve a Midtown garage in advance and allow time to walk from the garage to the arena.',
    break:'Before the set',inside:'Browse the team store in Chase Square. For show posters, check the event merch stand. Family restrooms and Guest Experience desks are at sections 117 and 227.',egress:15},
  'phoenix-mall-of-asia':{
    transit:'Plan a bus journey to Byatarayanapura on Bellary Road, then allow time to reach the cinema inside Phoenix Mall of Asia.',
    cab:'Set Phoenix Mall of Asia, Bellary Road, as your destination and follow cinema signs from the drop-off.',
    drive:'Allow time for mall parking, the lift and cinema security. Keep a photo of your parking level.',
    break:'Cinema interval',inside:'Use the foyer concession counter and signed restrooms. The cinema staff can confirm whether posters or other film merchandise are available.',egress:10},
  northline:{
    transit:'Northline Park is fictional. Use the route planner for your real Mumbai dining destination.',
    cab:'Use your restaurant’s Juhu address for an actual cab booking. Northline Park is an illustrative venue.',
    drive:'Confirm parking at your Mumbai restaurant before driving. Northline Park has no physical address.',
    break:'Half-time',inside:'In the simulated bowl, the concourse serves each stand. Use the amenity pins to locate food, restrooms and the merchandise stall.',egress:25},
}

export function buildItinerary(event: Event,input: PlanInput) {
  const venue = eventVenue(event)
  const guide = guides[venue.slug]
  const start = Date.parse(event.startsAt)
  const end = start + event.duration * 60000
  const dinner = end + guide.egress * 60000
  const format = (instant:number) => new Intl.DateTimeFormat('en-GB',{timeZone:venue.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(instant)
  const options = diningSpots.filter(spot => spot.venue === venue.slug && servesAt(spot,end,venue.timezone) && servesAt(spot,dinner,venue.timezone))
  const restaurant = options.find(spot => spot.id === input.dining) ?? options.find(spot => spot.vibes.includes(input.vibe)) ?? options[0]
  const seat = input.seat ? layoutFor(event).seats.find(seat => seat.id === input.seat) : undefined
  const arrivalBuffer = event.category === 'movies' ? 25 : event.category === 'comedy' ? 45 : 60
  const arrival = start - arrivalBuffer * 60000
  const departure = arrival - input.journeyMinutes * 60000
  const route = guide[input.mode === 'Cab' ? 'cab' : input.mode === 'Drive' ? 'drive' : 'transit']
  const entry = seat ? entryFor(venue.slug,seat.section) : null
  const gate = seat ? `Section ${seat.section}, row ${seat.row}, seat ${seat.number} · ${entry} (demo layout).` : 'Choose a seat to see its entry in the demo layout.'
  const endOfMeal = dinner + (input.vibe === 'Family' ? 45 : input.vibe === 'Solo' ? 35 : 60) * 60000
  const returnAdvice = input.mode === 'Transit' ? 'Check the last service before dinner and arrange a cab if it ends earlier.' : input.mode === 'Cab' ? 'Meet your booked cab at a designated, well-lit pickup point.' : 'Allow time to reach your parked car before the garage closes.'
  const destination = venue.slug === 'northline' ? (restaurant?.name ?? 'Juhu') + ', Juhu, Mumbai' : venue.name + ', ' + venue.city
  const params = new URLSearchParams({api:'1',destination,travelmode:input.mode === 'Transit' ? 'transit' : 'driving'})
  if (input.origin.trim()) params.set('origin',input.origin.trim())
  return {
    before:`Leave ${input.origin.trim() || 'your starting point'} by ${format(departure)} for a ${format(arrival)} arrival, using your ${input.journeyMinutes}-minute travel allowance. ${route} ${gate}`,
    during:guide.inside,
    after:restaurant ? `Scheduled finish ${format(end)}. Aim for ${restaurant.name} at ${format(dinner)}. ${restaurant.description} Plan to head home around ${format(endOfMeal)}. ${returnAdvice}` : `Scheduled finish ${format(end)}. The listed restaurants have no matching service window. Eat before the event or arrange your return after the show. ${returnAdvice}`,
    departure:format(departure), arrival:format(arrival), end:format(end), dinner:format(dinner), breakLabel:guide.break,
    entryGate:entry,
    restaurant:restaurant ? {id:restaurant.id,name:restaurant.name,area:restaurant.area,source:restaurant.source,close:serviceWindow(restaurant,dinner,venue.timezone)?.close} : null,
    directions:'https://www.google.com/maps/dir/?' + params.toString(),
    available:options.map(({id,name,vibes})=>({id,name,vibes})),
  }
}
export type Itinerary = ReturnType<typeof buildItinerary>
