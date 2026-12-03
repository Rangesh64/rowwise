import sources from './photo-sources.json'

export type VenuePhoto = ReturnType<typeof photo>

function photo(key: keyof typeof sources, caption: string) {
  return { src: `/photography/${key}.webp`, caption, ...sources[key] }
}

export const venuePhotos: Record<string, VenuePhoto[]> = {
  chinnaswamy: [
    photo('chin2', 'Floodlit match at M. Chinnaswamy Stadium'),
    photo('chin1', 'The oval from the upper stand'),
    photo('chin3', 'India and Pakistan on the field in Bengaluru'),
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
    photo('cinema2', 'Inside the auditorium at Phoenix Mall of Asia'),
    photo('cinema1', 'The Megaplex lobby in Bengaluru'),
    photo('cinema3', 'Opening of the 14-screen Megaplex in April 2024'),
  ],
  northline: [
    photo('football2', 'Mumbai Football Arena during India vs Puerto Rico'),
    photo('football1', 'Mumbai Football Arena from behind the goal'),
    photo('football3', 'D. Y. Patil Stadium in Navi Mumbai'),
  ],
}
