type Point = [number, number]
type AmenityKind = 'entry' | 'toilets' | 'food' | 'help' | 'transit'
type Amenity = {
  id: string
  kind: AmenityKind
  label: string
  detail: string
  point: Point
}
type MapSection = {
  code: string
  name: string
  point: Point
  shape: string
  entry: string
  aisles: readonly number[]
}
type VenueMap = {
  focus: 'cricket' | 'football' | 'arena' | 'cinema'
  sections: MapSection[]
  amenities: Amenity[]
  tierAfter?: string
  reference?: { label: string; url: string }
}

export const mapWidth = 400
export const mapHeight = 240

// Coordinates in an illustrative plan, independent of seat IDs and inventory.
function arcBand(cx: number, cy: number, rx: number, ry: number, depth: number, start: number, end: number) {
  const at = (r: number, angle: number) => {
    const radians = angle * Math.PI / 180
    return [cx + (rx + r) * Math.cos(radians), cy + (ry + r) * Math.sin(radians)].map(n => n.toFixed(1)).join(' ')
  }
  return `M${at(0, start)} A${rx} ${ry} 0 0 1 ${at(0, end)} L${at(depth, end)} A${rx + depth} ${ry + depth} 0 0 0 ${at(depth, start)} Z`
}

type Block = [name: string, point: Point, shape: string, entry: string, aisles?: readonly number[]]
const sections = (blocks: Block[]): MapSection[] => blocks.map(([name, point, shape, entry, aisles = []], index) => ({
  code: String(101 + index), name, point, shape, entry, aisles,
}))
const marker = (id: string, kind: AmenityKind, label: string, detail: string, point: Point): Amenity => ({
  id, kind, label, detail, point,
})

const chinnaswamyBand = (start: number, end: number) => arcBand(200, 118, 102, 60, 24, start, end)
const lordsBand = (start: number, end: number, depth = 24) => arcBand(187, 122, 96, 59, depth, start, end)

const venueMaps: Record<string, VenueMap> = {
  chinnaswamy: {
    focus: 'cricket',
    sections: sections([
      ['Pavilion side', [87, 118], chinnaswamyBand(158, 202), 'ticket', [8]],
      ['Northwest boundary', [120, 67], chinnaswamyBand(204, 246), 'cubbon', [8]],
      ['North boundary', [200, 46], chinnaswamyBand(248, 292), 'cubbon', [5, 11]],
      ['Northeast boundary', [280, 67], chinnaswamyBand(294, 336), 'cubbon', [8]],
      ['East boundary', [313, 118], chinnaswamyBand(-22, 22), 'link', [5, 11]],
      ['Southeast boundary', [280, 169], chinnaswamyBand(24, 66), 'link', [8]],
      ['South boundary', [200, 190], chinnaswamyBand(68, 112), 'mg', [4, 12]],
      ['Southwest boundary', [120, 169], chinnaswamyBand(114, 156), 'mg', [8]],
    ]),
    amenities: [
      marker('cubbon', 'entry', 'Cubbon Road', 'Approach from Cubbon Road. Use the gate printed on your match ticket.', [137, 23]),
      marker('link', 'entry', 'Link Road', 'Check your ticket for Link Road entry on match day.', [351, 119]),
      marker('mg', 'entry', 'MG Road', 'Check your ticket for entry from the MG Road approach.', [257, 217]),
      marker('metro', 'transit', 'Cubbon Park Metro', 'Purple Line. Follow the stadium signs from the station.', [55, 40]),
    ],
    tierAfter: 'D',
    reference: { label: 'RCB matchday guide', url: 'https://www.youtube.com/watch?v=tQmzgv1TOtY' },
  },
  lords: {
    focus: 'cricket',
    sections: sections([
      ['Pavilion', [79, 124], lordsBand(155, 201, 29), 'ticket', [4, 12]],
      ['Warner Stand', [125, 63], lordsBand(205, 247, 19), 'north', [6]],
      ['Grand Stand', [190, 49], lordsBand(249, 299, 32), 'north', [5, 11]],
      ['Compton Stand', [268, 73], lordsBand(302, 350, 27), 'north', [7]],
      ['Edrich Stand', [291, 150], lordsBand(8, 40, 28), 'heyhoe', [9]],
      ['Mound Stand', [239, 181], lordsBand(43, 75, 35), 'heyhoe', [6, 12]],
      ['Tavern Stand', [184, 193], lordsBand(77, 110, 23), 'heyhoe', [10]],
      ['Allen Stand', [123, 173], lordsBand(113, 151, 22), 'heyhoe', [4]],
    ]),
    amenities: [
      marker('north', 'entry', 'North Gate', 'General admission entrance on Wellington Place. Check the current ground map.', [265, 24]),
      marker('heyhoe', 'entry', 'Heyhoe-Flint Gate', 'General admission entrance on St John’s Wood Road.', [292, 216]),
      marker('village', 'food', 'Food Village', 'Food and drink by the Nursery Ground.', [364, 115]),
      marker('compton', 'toilets', 'Compton facilities', 'Accessible toilets are available at ground level in the Compton Stand.', [313, 65]),
    ],
    reference: { label: 'Lord’s official ground map', url: 'https://www.lords.org/lords/visit-us/ground-map' },
  },
  'madison-square-garden': {
    focus: 'arena',
    sections: sections([
      ['Lower bowl left', [116, 107], 'M99 79 139 82 154 113 142 133 101 127 88 101Z', 'eighth', [6]],
      ['Lower bowl centre', [200, 133], 'M155 116 Q200 140 245 116 L250 139 Q200 165 150 139Z', 'chase', [8]],
      ['Lower bowl right', [284, 107], 'M301 79 261 82 246 113 258 133 299 127 312 101Z', 'chase', [10]],
      ['Upper bowl left', [67, 126], 'M67 67 93 71 78 101 91 132 115 147 103 160 77 148 61 117 55 92Z', 'eighth', [6, 12]],
      ['Upper bowl centre', [200, 181], 'M117 149 Q200 180 283 149 L295 176 Q200 211 105 176Z', 'chase', [8]],
      ['Upper bowl right', [333, 126], 'M333 67 307 71 322 101 309 132 285 147 297 160 323 148 339 117 345 92Z', 'chase', [4, 10]],
    ]),
    amenities: [
      marker('chase', 'entry', 'Chase Square', 'Seventh Avenue entrance, between West 31st and West 33rd Streets.', [310, 204]),
      marker('eighth', 'entry', 'Eighth Avenue', 'Chase entrances on the Eighth Avenue side. Check your event ticket for entry instructions.', [88, 204]),
      marker('117', 'toilets', 'Family restroom · 117', 'Family restroom and Guest Experience near section 117.', [324, 68]),
      marker('227', 'help', 'Guest Experience · 227', 'Guest Experience and a family restroom near section 227.', [364, 150]),
      marker('garden', 'food', 'Garden Concourse', 'Check the arena guide for open food and drink concessions.', [36, 150]),
    ],
    reference: { label: 'Madison Square Garden venue guide', url: 'https://www.msg.com/madison-square-garden/venue-guide/' },
  },
  'phoenix-mall-of-asia': {
    focus: 'cinema',
    sections: sections([
      ['Screen left', [95, 121], 'M81 78 130 77 130 164 62 164Z', 'lobby', [6]],
      ['Centre block', [200, 121], 'M143 77 257 77 257 164 143 164Z', 'lobby', []],
      ['Screen right', [305, 121], 'M319 78 270 77 270 164 338 164Z', 'lobby', [10]],
    ]),
    amenities: [
      marker('lobby', 'entry', 'Cinema lobby', 'Follow the cinema lobby signs to your auditorium. Check your ticket for the screen number.', [200, 204]),
      marker('snacks', 'food', 'Lobby concessions', 'Look for the cinema snack counter. The pin shows the lobby, not a surveyed counter location.', [99, 204]),
      marker('toilets', 'toilets', 'Restrooms from lobby', 'Follow the cinema and mall signs from the lobby. The precise restroom location is unverified.', [301, 204]),
    ],
    reference: { label: 'PVR INOX ScreenX announcement', url: 'https://nsearchives.nseindia.com/corporate/PVRINOX_11042024130216_PVRINOXOpeningofscreens11042024.pdf' },
  },
  northline: {
    focus: 'football',
    sections: sections([
      ['West touchline', [76, 119], 'M57 78 94 78 94 160 57 160Z', 'west', [8]],
      ['Northwest curve', [97, 57], 'M58 72 Q61 37 119 37 L119 67 95 72Z', 'west', [4, 12]],
      ['North end', [200, 53], 'M126 37 274 37 274 69 126 69Z', 'north', [8]],
      ['Northeast curve', [303, 57], 'M342 72 Q339 37 281 37 L281 67 305 72Z', 'east', [4, 12]],
      ['East touchline', [324, 119], 'M343 78 306 78 306 160 343 160Z', 'east', [8]],
      ['Southeast curve', [303, 182], 'M342 166 Q339 202 281 202 L281 172 305 166Z', 'east', [4, 12]],
      ['South end', [200, 186], 'M126 169 274 169 274 202 126 202Z', 'south', [8]],
      ['Southwest curve', [97, 182], 'M58 166 Q61 202 119 202 L119 172 95 166Z', 'south', [4, 12]],
    ]),
    amenities: [
      marker('west', 'entry', 'West Turnstiles', 'Main entry beside the west touchline in this demo ground.', [30, 102]),
      marker('north', 'entry', 'North Turnstiles', 'Demo entry behind the north goal.', [200, 19]),
      marker('east', 'entry', 'East Turnstiles', 'Demo entry beside the east touchline.', [370, 104]),
      marker('south', 'entry', 'South Turnstiles', 'Demo entry behind the south goal.', [198, 221]),
      marker('kiosk', 'food', 'South stand kiosk', 'Demo food and drinks kiosk on the south concourse.', [279, 216]),
      marker('wc', 'toilets', 'West concourse toilets', 'Demo restroom block beside the west stand.', [29, 161]),
    ],
  },
}

export function venueMapFor(venue: string): VenueMap {
  return venueMaps[venue]
}

export function entryFor(venue: string, code: string) {
  const map = venueMapFor(venue)
  const section = map?.sections.find(item => item.code === code)
  return map?.amenities.find(amenity => amenity.id === section?.entry)?.label ?? 'See ticket for entry'
}
