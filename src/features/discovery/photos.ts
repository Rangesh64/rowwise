import sources from './photo-sources.json'

export type VenuePhoto = ReturnType<typeof photo>

export function photo(key: keyof typeof sources, caption: string) {
  return { src: `/photography/${key}.webp`, caption, ...sources[key] }
}

export const venuePhotos: Record<string, VenuePhoto[]> = {
  chinnaswamy: [
    photo('chinnaswamy-2024', 'Chinnaswamy Stadium during the India vs New Zealand Test in October 2024'),
    photo('chin2', 'RCB face Rajasthan Royals under the Bengaluru floodlights'),
    photo('chin1', 'Mumbai Indians visit RCB, seen from the covered stand'),
    photo('chin3', 'RCB warm up before the Cape Cobras match'),
  ],
  lords: [
    photo('lords2', 'The Media Centre above the stands at Lord’s'),
    photo('lords1', 'The red-brick Pavilion across the wicket'),
    photo('lords3', 'A match in progress at Lord’s'),
  ],
  'madison-square-garden': [
    photo('msg1', 'The arena bowl at Madison Square Garden'),
    photo('msg2', 'Madison Square Garden from the street'),
    photo('msg3', 'Eric Clapton performing at the Garden in 2015'),
  ],
  'phoenix-mall-of-asia': [
    photo('cinema2', 'The ScreenX auditorium with both projection walls lit'),
    photo('cinema1', 'The Megaplex lobby in Bengaluru'),
    photo('cinema3', 'The indoor garden at Phoenix Mall of Asia'),
  ],
  northline: [
    photo('football2', 'Mumbai Football Arena during India vs Puerto Rico'),
    photo('football1', 'Mumbai Football Arena from behind the goal'),
    photo('football3', 'D. Y. Patil Stadium in Navi Mumbai'),
  ],
}
