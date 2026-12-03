export type VenueKind = 'football' | 'cricket' | 'cinema' | 'arena'
export type Category = 'cricket' | 'football' | 'movies' | 'comedy'
export type Venue = { slug: string; name: string; city: string; country: string; kind: VenueKind; currency: string; timezone: string; description: string; accent: string }
export type Event = { slug: string; venue: string; title: string; category: Category; startsAt: string; duration: number; price: number; subtitle: string }
export const venues: Venue[] = [
  {slug:'chinnaswamy',name:'M. Chinnaswamy Stadium',city:'Bengaluru',country:'India',kind:'cricket',currency:'INR',timezone:'Asia/Kolkata',description:'Cricket under lights. Explore an illustrative oval bowl and find your angle on the wicket.',accent:'#C9F16A'},
  {slug:'lords',name:"Lord’s Cricket Ground",city:'London',country:'United Kingdom',kind:'cricket',currency:'GBP',timezone:'Europe/London',description:'A different pace of cricket. Compare the boundary and wicket perspectives in our simulated ground.',accent:'#B87955'},
  {slug:'madison-square-garden',name:'Madison Square Garden',city:'New York',country:'United States',kind:'arena',currency:'USD',timezone:'America/New_York',description:'One stage. A room full of laughter. Preview the distance and angle from a simulated arena seat.',accent:'#D4ACDA'},
  {slug:'phoenix-mall-of-asia',name:'INOX Megaplex, Phoenix Mall of Asia',city:'Bengaluru',country:'India',kind:'cinema',currency:'INR',timezone:'Asia/Kolkata',description:'Find your sweet spot between screen and sound in an illustrative cinema auditorium.',accent:'#E1A46C'},
  {slug:'northline',name:'Northline Park',city:'Mumbai',country:'India',kind:'football',currency:'INR',timezone:'Asia/Kolkata',description:'Our original fictional football ground. Follow the touchline or get behind the goal.',accent:'#C9F16A'},
]
export const events: Event[] = [
  {slug:'bengaluru-under-lights',venue:'chinnaswamy',title:'RCB vs CSK · IPL Night Clash',category:'cricket',startsAt:'2026-12-12T19:30:00+05:30',duration:210,price:1200,subtitle:'T20 cricket · Evening session'},
  {slug:'an-afternoon-at-lords',venue:'lords',title:'The Ashes: 3rd Test — England vs Australia',category:'cricket',startsAt:'2027-06-12T13:00:00+01:00',duration:240,price:35,subtitle:'Test cricket · Afternoon session'},
  {slug:'the-big-room',venue:'madison-square-garden',title:'Zakir Khan Live at Madison Square Garden',category:'comedy',startsAt:'2026-12-19T20:00:00-05:00',duration:120,price:45,subtitle:'Stand-up comedy · Live performance'},
  {slug:'the-evening-picture',venue:'phoenix-mall-of-asia',title:'Interstellar: 10th Anniversary — ScreenX 270° Laser',category:'movies',startsAt:'2026-12-12T18:30:00+05:30',duration:150,price:350,subtitle:'Science fiction · ScreenX presentation'},
  {slug:'northline-derby',venue:'northline',title:'Mumbai City vs Bengaluru FC · The Derby',category:'football',startsAt:'2026-12-12T19:30:00+05:30',duration:120,price:1400,subtitle:'Football · Evening kickoff'},
]
export const getEvent = (slug: string) => events.find(event => event.slug === slug)
export const getVenue = (slug: string) => venues.find(venue => venue.slug === slug)
export const eventVenue = (event: Event) => getVenue(event.venue)!
export const eventTime = (event: Event) => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:eventVenue(event).timezone,timeZoneName:'short'}).format(new Date(event.startsAt))
export const formatPrice = (amount: number, currency = 'INR') => new Intl.NumberFormat('en-GB',{style:'currency',currency,maximumFractionDigits:0}).format(amount)
