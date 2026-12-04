import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bowl, cricketBowl, type Seat } from './geometry'
import type { VenueLayout } from './layout'

import { towerPositions } from './sightline'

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

  finish(scene: T.Object3D) {
    for (const [kind, pieces] of Object.entries(this.groups)) {
      if (!pieces.length) continue
      const merged = mergeGeometries(pieces)!
      pieces.forEach(piece => piece.dispose())
      const mat = kind === 'light'
        ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: .83, side: kind === 'interior' ? T.FrontSide : T.DoubleSide })
      const mesh = new T.Mesh(merged, mat)
      mesh.castShadow = mesh.receiveShadow = kind !== 'light'
      scene.add(mesh)
    }
  }
}

const tau = Math.PI * 2
function oval(angle: number, x: number, y: number, z: number): Point {
  return [Math.cos(angle) * x, y, Math.sin(angle) * z]
}

function terraces(model: Architecture, cricket: boolean) {
  const position = cricket ? cricketBowl : bowl
  for (let stand = 0; stand < 8; stand++) {
    for (let segment = 0; segment < 16; segment++) {
      const a = (stand - .47 + .94 * segment / 16) * Math.PI / 4
      const b = a + .94 * Math.PI / 64
      const steps = cricket ? 24 : 16
      const rowsPerStep = 8 / steps
      for (let step = 0; step < steps; step++) {
        const row = -.5 + (step + .5) * rowsPerStep
        const near = position(a, row - rowsPerStep / 2), far = position(a, row + rowsPerStep / 2)
        const nearB = position(b, row - rowsPerStep / 2), farB = position(b, row + rowsPerStep / 2)
        const height = position(a, row)[1] - .35
        near[1] = nearB[1] = far[1] = farB[1] = height
        model.quad(near, nearB, farB, far, step % 3 ? '#878a83' : '#adb2a5')
        const priorHeight = position(a, row - rowsPerStep)[1] - .35
        model.quad(near, [near[0], priorHeight, near[2]], [nearB[0], priorHeight, nearB[2]], nearB, cricket ? (step < 12 ? '#a43736' : '#374967') : '#45655e')
        if (step === steps - 1) {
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
    model.part(new T.CylinderGeometry(68, 68, .18, 96).scale(1, 1, 1.072), '#60975b')
    for (let z = -64; z < 66; z += 8) {
      const halfWidth = 67 * Math.sqrt(1 - (Math.max(Math.abs(z), Math.abs(z + 4)) / 73) ** 2)
      model.box([0, .096, z + 2], [halfWidth * 2, .008, 4], '#6ca265')
    }
    model.box([0, .14, 0], [3.05, .09, 20.12], '#c6ae7c')
    for (const sign of [-1, 1]) {
      line(0, sign * 8.84, 4.6, .12)
      for (const x of [-.095, 0, .095]) model.box([x, .52, sign * 10.06], [.045, .71, .045], '#fff1d8')
    }
    model.part(new T.RingGeometry(64.8, 65, 128).rotateX(-Math.PI / 2).scale(1, 1, 1.072).translate(0, .15, 0), '#f3ebbd')
    for (const side of [-1, 1]) model.box([0, 3.4, side * 72], [12, 6.8, .38], '#edece1')
    for (let segment = 0; segment < 96; segment++) {
      const a = segment * tau / 96, b = a + tau / 96 - .004
      const near = oval(a, 67.3, .3, 72.1), far = oval(b, 67.3, .3, 72.1)
      model.quad(near, far, [far[0], 1.2, far[2]], [near[0], 1.2, near[2]], segment % 8 < 4 ? '#304778' : '#b34b4d')
    }
  } else {
    for (let i = 0; i < 10; i++) model.box([0, 0, -49.5 + i * 11], [74, .20, 11], i % 2 ? '#579151' : '#639d5d')
    line(0, 0, 68, .19)
    model.part(new T.RingGeometry(9.05, 9.25, 64).rotateX(-Math.PI / 2).translate(0, .17, 0), '#f2edcf')
    for (const sign of [-1, 1]) {
      line(sign * 34, 0, .19, 105)
      line(0, sign * 52.5, 68, .19)
      line(0, sign * 36, 40.32, .19)
      line(0, sign * 47, 18.32, .19)
      for (const side of [-1, 1]) {
        line(side * 20.16, sign * 44.25, .19, 16.5)
        line(side * 9.16, sign * 49.75, .19, 5.5)
        model.box([side * 3.66, 1.22, sign * 52.6], [.12, 2.44, .12], '#f9f1d7')
      }
      model.box([0, 2.44, sign * 52.6], [7.44, .12, .12], '#f9f1d7')
    }
  }
}

function floodlights(model: Architecture, cricket: boolean) {
  for (const [x, height, z] of towerPositions(cricket ? 'cricket' : 'football')) {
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
    const peak = oval(mid, 101, 33, 106), left = oval(a + .003, 100, 28, 105), right = oval(b - .003, 100, 28, 105)
    const lipL = oval(a + .003, 85, 29, 90), lipR = oval(b - .003, 85, 29, 90)
    model.quad(left, lipL, lipR, peak, '#f4efdc')
    model.quad(peak, lipR, right, right, '#d7d9ca')
    model.beam(oval(mid, 101, 0, 106), peak, .22, '#758782')
    model.beam(lipL, lipR, .1, '#af4434')
  }
}

function lords(model: Architecture) {
  for (const x of [-7, 7]) model.box([x, 15, -104], [2.3, 30, 3.4], '#dedbd2')
  const pod = (width: number, height: number, depth: number, y: number, z: number, color: string) =>
    model.part(new T.SphereGeometry(1, 36, 16).scale(width, height, depth).translate(0, y, z), color)
  pod(18, 5.2, 6.2, 33, -103, '#f1f0e6')
  pod(15.7, 2.15, 4, 33.8, -100.1, '#3f6267')
  model.box([0, 12.5, 105], [36, 25, 8], '#9d4c3d')
  for (const x of [-14, 0, 14]) {
    model.box([x, 23, 104.3], [6, 13, 9], '#a15742')
    const roof = new T.ConeGeometry(5.6, 3.3, 4).rotateY(Math.PI / 4).translate(x, 31, 104.3)
    model.part(roof, '#4b5456')
  }
  for (const y of [16.4, 20.6, 23.5]) {
    model.box([0, y, 100], [36.8, .38, 2.4], '#e9dfc7')
    for (let x = -17; x <= 17; x += 2) {
      model.box([x, y + .98, 100.4], [.19, 1.9, .22], '#e9dfc7')
      model.box([x + .8, y + .9, 100.8], [1.2, 1.45, .18], '#394f4c')
    }
  }
}

function auditorium(model: Architecture, seats: Seat[], cinema: boolean, roof: Architecture) {
  if (cinema) {
    model.box([0, -.35, 5], [37, .5, 38], '#14141b')
    for (const seat of seats.filter(s => s.number === 8)) {
      const [x, y, z] = seat.position
      model.box([x + .325, (y - .32) / 2, z], [11.22, y - .32, 2.65], '#29242a')
      for (const side of [-1, 1]) {
        model.box([x + .325 + side * 5.42, y - .31, z - 1.2], [.24, .035, .12], '#ffb657', 'light')
      }
    }
    for (const side of [-1, 1]) {
      for (let z = -9; z <= 22; z += 1.7) {
        model.box([side * 17.65, 6, z], [.35, 12, 1.58], '#282331')
        model.box([side * 17.43, 10.85, z], [.09, .055, 1.5], '#df9b67', 'light')
      }
      for (let z = -6; z < 22; z += 6)
        model.box([side * 17.3, 8.5, z], [.58, .81, .6], '#15141c')
    }
    // An inward-facing ceiling keeps the overview open from above.
    roof.quad([-18, 12, -10], [18, 12, -10], [18, 12, 23], [-18, 12, 23], '#22202b', 'interior')
    model.quad([18, 0, 23], [18, 12, 23], [-18, 12, 23], [-18, 0, 23], '#34303b', 'interior')
    for (const seat of seats) {
      const [x, y, z] = seat.position
      for (const side of [-1, 1]) model.box([x + side * .27, y + .12, z], [.08, .14, .54], '#66353c')
    }
  } else {
    for (const seat of seats.filter(s => s.number === 8)) {
      const upper = Number(seat.section) >= 104
      const radius = Math.hypot(seat.position[0], seat.position[2] + 15)
      const center = ((Number(seat.section) - 101) % 3 - 1) * 50
      const point = (a: number, r: number, h: number): Point => [Math.sin(a) * r, h, -15 + Math.cos(a) * r]
      for (let i = 0; i < 12; i++) {
        const a = (center - 23 + i * 46 / 12) * Math.PI / 180, b = a + 46 / 12 * Math.PI / 180
        const y = seat.position[1] - .34
        model.quad(point(a, radius - 1.16, y), point(b, radius - 1.16, y), point(b, radius + 1.16, y), point(a, radius + 1.16, y), '#454451')
        model.quad(point(a, radius - 1.16, y), point(b, radius - 1.16, y), point(b, radius - 1.16, y - (upper ? 1.05 : .34)), point(a, radius - 1.16, y - (upper ? 1.05 : .34)), '#282932')
      }
    }
    model.box([0, -.36, 4], [92, .45, 85], '#292a33')
    model.beam([0, 1.4, -15], [0, 2.92, -15], .033, '#bbc3c2')
    model.box([0, 1.45, -15], [.45, .06, .45], '#302d30')
    model.box([0, 2.92, -14.95], [.08, .08, .21], '#31313a')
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
      roof.quad(outer, node(b, 53, 26), node(b, 9, 20), inner, rib % 2 ? '#604d43' : '#736054', 'interior')
      roof.beam(outer, inner, .18, '#ac8f6a')
      model.beam(node(a, 52, 14), node(b, 52, 14), .23, '#d59753', 'light')
      if (Math.sin(a) < -.1) {
        model.quad(node(a, 52, 0), node(b, 52, 0), node(b, 52, 22), node(a, 52, 22), '#41424a')
      }
    }
  }
}

export function addArchitecture(scene: T.Scene, kind: VenueLayout['kind'], venue: string, seats: Seat[]) {
  const model = new Architecture()
  const roof = new Architecture()
  const overhead = new T.Group()
  if (kind === 'football' || kind === 'cricket') {
    const cricket = kind === 'cricket'
    model.part(new T.CylinderGeometry(1, 1.02, 1.2, 80).scale(cricket ? 104 : 63, 1, cricket ? 110 : 83).translate(0, venue === 'lords' ? -2.2 : -.8, 0), '#48564f')
    terraces(model, cricket)
    const turf = new Architecture()
    field(turf, cricket)
    const fieldGroup = new T.Group()
    turf.finish(fieldGroup)
    if (venue === 'lords') fieldGroup.rotation.z = Math.atan2(2.46, 136)
    scene.add(fieldGroup)
    if (venue === 'lords') lords(model)
    else if (cricket) canopy(roof)
    floodlights(model, cricket)
  } else auditorium(model, seats, kind === 'cinema', roof)
  model.finish(scene)
  roof.finish(overhead)
  scene.add(overhead)
  return overhead
}
