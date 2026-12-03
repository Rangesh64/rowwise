import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bowl, type Seat } from './geometry'
import type { VenueLayout } from './layout'

type Point = [number, number, number]
type Surface = 'stone' | 'light' | 'interior'

class Architecture {
  private groups: Record<Surface, T.BufferGeometry[]> = { stone: [], light: [], interior: [] }

  part(geometry: T.BufferGeometry, color: string, surface: Surface = 'stone') {
    const vertices = geometry.index ? geometry.toNonIndexed() : geometry
    vertices.deleteAttribute('uv')
    if (!vertices.hasAttribute('normal')) vertices.computeVertexNormals()
    const tint = new T.Color(color)
    const colors = new Float32Array(vertices.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    vertices.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.groups[surface].push(vertices)
    if (geometry !== vertices) geometry.dispose()
  }

  box(p: Point, size: Point, color: string, surface?: Surface) {
    this.part(new T.BoxGeometry(...size).translate(...p), color, surface)
  }

  beam(start: Point, end: Point, radius: number, color: string, surface?: Surface) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end)
    const vector = b.clone().sub(a)
    const rod = new T.CylinderGeometry(radius, radius, vector.length(), 6)
    rod.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), vector.normalize()))
    rod.translate(...a.lerp(b, .5).toArray())
    this.part(rod, color, surface)
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: string, surface?: Surface) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
    this.part(geometry, color, surface)
  }

  finish(scene: T.Scene) {
    for (const [kind, pieces] of Object.entries(this.groups)) {
      if (!pieces.length) continue
      const merged = mergeGeometries(pieces)!
      pieces.forEach(piece => piece.dispose())
      const mat = kind === 'light'
        ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: .83, side: kind === 'interior' ? T.FrontSide : T.DoubleSide })
      scene.add(new T.Mesh(merged, mat))
    }
  }
}

const tau = Math.PI * 2
function oval(angle: number, x: number, y: number, z: number): Point {
  return [Math.cos(angle) * x, y, Math.sin(angle) * z]
}

function terraces(model: Architecture, cricket: boolean) {
  const position = cricket
    ? (a: number, r: number) => oval(a, 41 + r * 1.65, .9 + r * .75, 48 + r * 1.65)
    : bowl
  for (let stand = 0; stand < 8; stand++) {
    for (let segment = 0; segment < 16; segment++) {
      const a = (stand - .47 + .94 * segment / 16) * Math.PI / 4
      const b = a + .94 * Math.PI / 64
      for (let row = 0; row < 8; row++) {
        const near = position(a, row - .5), far = position(a, row + .5)
        const nearB = position(b, row - .5), farB = position(b, row + .5)
        const height = position(a, row)[1] - .33
        near[1] = nearB[1] = far[1] = farB[1] = height
        model.quad(near, nearB, farB, far, '#9a9a89')
        model.quad(near, [near[0], height - .75, near[2]], [nearB[0], height - .75, nearB[2]], nearB, '#55635e')
        if (row === 7) {
          model.quad(far, farB, [farB[0], 0, farB[2]], [far[0], 0, far[2]], '#637369')
        }
      }
    }
  }
}

function field(model: Architecture, cricket: boolean) {
  const line = (x: number, z: number, width: number, length: number) =>
    model.box([x, .16, z], [width, .025, length], '#f2edcf')
  if (cricket) {
    model.part(new T.CylinderGeometry(39, 39, .18, 96).scale(1, 1, 1.18), '#60975b')
    model.box([0, .14, 0], [3.8, .09, 21], '#c6ae7c')
    for (const sign of [-1, 1]) {
      line(0, sign * 8.2, 4.6, .12)
      for (const x of [-.3, 0, .3]) model.box([x, .64, sign * 9.2], [.1, .9, .1], '#fff1d8')
    }
    model.part(new T.RingGeometry(37.5, 37.73, 100).rotateX(-Math.PI / 2).scale(1, 1, 1.18).translate(0, .15, 0), '#f3ebbd')
  } else {
    for (let i = 0; i < 10; i++) model.box([0, 0, -41.4 + i * 9.2], [59, .20, 9.2], i % 2 ? '#579151' : '#639d5d')
    line(0, 0, 54, .19)
    model.part(new T.RingGeometry(6.8, 7, 64).rotateX(-Math.PI / 2).translate(0, .17, 0), '#f2edcf')
    for (const sign of [-1, 1]) {
      line(sign * 27, 0, .19, 86)
      line(0, sign * 43, 54, .19)
      line(0, sign * 31, 31, .19)
      line(0, sign * 38, 13, .19)
      for (const side of [-1, 1]) {
        line(side * 15.5, sign * 37, .19, 12)
        line(side * 6.5, sign * 40.5, .19, 5)
        model.box([side * 3.6, 1.05, sign * 43.2], [.16, 2.1, .16], '#f9f1d7')
      }
      model.box([0, 2.1, sign * 43.2], [7.36, .16, .16], '#f9f1d7')
    }
  }
}

function floodlights(model: Architecture, height: number) {
  for (const x of [-45, 45]) for (const z of [-48, 48]) {
    const side = Math.sign(z)
    for (const offset of [-.8, .8]) model.beam([x + offset, 0, z], [x + offset, height, z], .22, '#a5aea4')
    for (let y = 1; y < height - 2; y += 3) {
      model.beam([x - .8, y, z], [x + .8, y + 3, z], .1, '#a5aea4')
      model.beam([x + .8, y, z], [x - .8, y + 3, z], .1, '#a5aea4')
    }
    model.box([x, height, z], [6.7, 2.1, .65], '#3e4b4a')
    for (let i = 0; i < 7; i++) for (let row = 0; row < 2; row++) {
      model.box([x - 2.75 + i * .92, height - .45 + row * .9, z - side * .36], [.7, .62, .08], '#fff2c7', 'light')
    }
  }
}

function canopy(model: Architecture) {
  for (let bay = 0; bay < 32; bay++) {
    const a = tau * bay / 32, b = tau * (bay + 1) / 32, mid = (a + b) / 2
    const peak = oval(mid, 57, 14.5, 64), left = oval(a + .003, 56, 9, 63), right = oval(b - .003, 56, 9, 63)
    const lipL = oval(a + .003, 49.8, 10.4, 57), lipR = oval(b - .003, 49.8, 10.4, 57)
    model.quad(left, lipL, lipR, peak, '#f4efdc')
    model.quad(peak, lipR, right, right, '#d7d9ca')
    model.beam(oval(mid, 57, 0, 64), peak, .22, '#758782')
    model.beam(lipL, lipR, .1, '#af4434')
  }
}

function lords(model: Architecture) {
  for (const x of [-7, 7]) model.box([x, 6.5, -63], [2.3, 13, 3.4], '#dedbd2')
  const pod = (width: number, height: number, depth: number, y: number, z: number, color: string) =>
    model.part(new T.SphereGeometry(1, 36, 16).scale(width, height, depth).translate(0, y, z), color)
  pod(18, 5.2, 6.2, 15, -62, '#f1f0e6')
  pod(15.7, 2.15, 4, 15.8, -59.1, '#3f6267')
  model.box([0, 4.9, 65], [36, 9.8, 8], '#9d4c3d')
  for (const x of [-14, 0, 14]) {
    model.box([x, 8, 64.3], [6, 13, 9], '#a15742')
    const roof = new T.ConeGeometry(5.6, 3.3, 4).rotateY(Math.PI / 4).translate(x, 16, 64.3)
    model.part(roof, '#4b5456')
  }
  for (const y of [3.4, 7.6, 10.5]) {
    model.box([0, y, 60], [36.8, .38, 2.4], '#e9dfc7')
    for (let x = -17; x <= 17; x += 2) {
      model.box([x, y + .98, 60.4], [.19, 1.9, .22], '#e9dfc7')
      model.box([x + .8, y + .9, 60.8], [1.2, 1.45, .18], '#394f4c')
    }
  }
}

function auditorium(model: Architecture, seats: Seat[], cinema: boolean) {
  for (const seat of seats.filter(s => s.number === 8)) {
    const [x, y, z] = seat.position
    model.box([x + .68, y / 2 - .2, z], [22.4, y - .33, cinema ? 2.2 : 2.3], '#39424b')
    model.box([x - 10.4, y - .27, z - .7], [.35, .08, .32], '#dfa356', 'light')
  }
  if (cinema) {
    model.box([0, -.55, 5], [77, .9, 57], '#28262e')
    const drawPanel = (left: Point, right: Point) => {
      const bands = ['#eeb986', '#dc9a77', '#b08180', '#846c7d', '#635f79', '#515671', '#444c66', '#36435b']
      for (const [index, color] of bands.entries()) {
        const low = 3 + index * 1.95, high = low + 1.95
        model.quad([left[0], low, left[2]], [right[0], low, right[2]], [right[0], high, right[2]], [left[0], high, left[2]], color, 'interior')
      }
      model.beam([left[0], 2.85, left[2]], [right[0], 2.85, right[2]], .13, '#ffcb95', 'light')
    }
    drawPanel([-38, 0, -17], [38, 0, -17])
    drawPanel([-38, 0, 16], [-38, 0, -17])
    drawPanel([38, 0, -17], [38, 0, 16])
    for (const seat of seats.filter(s => s.rowIndex >= 6)) {
      const [x, y, z] = seat.position
      for (const side of [-1, 1]) model.box([x + side * .52, y + .24, z], [.18, .33, .95], '#713f37')
      model.box([x, y - .13, z - .65], [.79, .19, .68], '#925448')
    }
  } else {
    model.box([0, .7, -16], [37, 1.4, 17], '#94704d')
    model.box([0, 8.3, -24.6], [43, 14, .7], '#262c3b')
    for (let i = 0; i < 23; i++) {
      const height = 3 + Math.cos(i / 6) ** 2 * 7
      model.box([i * 1.55 - 17, 8, -24.1], [.16, height, .12], '#d99b54', 'light')
    }
    model.beam([-21, 17, -13], [21, 17, -13], .28, '#b9b5a8')
    for (let x = -18; x <= 18; x += 4) {
      model.box([x, 16.6, -13], [.98, 1, 1.4], '#60574d')
      model.box([x, 16.1, -12.8], [.7, .12, .9], '#ffd99d', 'light')
    }
    for (let rib = 0; rib < 48; rib++) {
      const a = tau * rib / 48, b = tau * (rib + 1) / 48
      const node = (angle: number, r: number, y: number): Point => {
        const p = oval(angle, r, y, r)
        p[2] += 10
        return p
      }
      const inner = node(a, 9, 20), outer = node(a, 53, 26)
      model.quad(outer, node(b, 53, 26), node(b, 9, 20), inner, rib % 2 ? '#604d43' : '#736054', 'interior')
      model.beam(outer, inner, .18, '#ac8f6a')
      model.beam(node(a, 52, 14), node(b, 52, 14), .23, '#d59753', 'light')
      if (Math.sin(a) < -.1) {
        model.quad(node(a, 52, 0), node(b, 52, 0), node(b, 52, 22), node(a, 52, 22), '#41424a')
      }
    }
  }
}

export function addArchitecture(scene: T.Scene, kind: VenueLayout['kind'], venue: string, seats: Seat[]) {
  const model = new Architecture()
  if (kind === 'football' || kind === 'cricket') {
    const cricket = kind === 'cricket'
    model.part(new T.CylinderGeometry(1, 1.02, 1.2, 80).scale(61, 1, 71).translate(0, -.8, 0), '#48564f')
    terraces(model, cricket)
    field(model, cricket)
    if (venue === 'lords') lords(model)
    else {
      floodlights(model, cricket ? 22 : 16)
      if (cricket) canopy(model)
    }
  } else auditorium(model, seats, kind === 'cinema')
  model.finish(scene)
}
