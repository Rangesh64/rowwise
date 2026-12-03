export const sections = [
  { code: '101', name: 'West touchline', price: 2400 },
  { code: '102', name: 'Northwest curve', price: 1800 },
  { code: '103', name: 'North end', price: 1400 },
  { code: '104', name: 'Northeast curve', price: 1800 },
  { code: '105', name: 'East touchline', price: 2400 },
  { code: '106', name: 'Southeast curve', price: 1800 },
  { code: '107', name: 'South end', price: 1400 },
  { code: '108', name: 'Southwest curve', price: 1800 },
] as const

export const rowLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const

export function bowl(angle: number, row: number): [number, number, number] {
  const power = (value: number) => Math.sign(value) * Math.abs(value) ** 0.64
  return [
    power(Math.cos(angle)) * (34 + row * 1.24),
    0.9 + row * 0.64,
    power(Math.sin(angle)) * (49 + row * 1.35),
  ]
}

export const seats: Seat[] = sections.flatMap((section, sectionIndex) =>
  rowLabels.flatMap((row, rowIndex) =>
    Array.from({ length: 16 }, (_, index) => {
      const number = index + 1
      const angle = (sectionIndex + (index - 7.5) * 0.053) * Math.PI / 4
      const position = bowl(angle, rowIndex)
      return { id: `${section.code}-${row}-${number}`, section: section.code, row, rowIndex, number, position, price: section.price }
    }),
  ),
)

export type Seat = {id: string; section: string; row: string; rowIndex: number; number: number; position: [number,number,number]; price: number; accessible?: boolean; aisle?: boolean; block?: string}
export const seatById = new Map(seats.map(seat => [seat.id, seat]))
export const money = (value: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(value)
