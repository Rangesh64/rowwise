import * as T from 'three'

// A single panoramic film frame spans the curved screen and both side walls.
export function addProjection(scene: T.Scene) {
  const frame = document.createElement('canvas')
  frame.width = 1536
  frame.height = 384
  const ctx = frame.getContext('2d')!
  const sky = ctx.createLinearGradient(0, 0, 0, 384)
  sky.addColorStop(0, '#060b1b')
  sky.addColorStop(.6, '#19243a')
  sky.addColorStop(1, '#090d18')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1536, 384)
  let seed = 211
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 2400; i++) {
    const x = noise() * 1536, y = noise() * 384
    const radius = noise() > .985 ? 1.4 : .15 + noise() * .6
    ctx.fillStyle = 'rgba(223,235,255,' + (.18 + noise() * .8) + ')'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.translate(775, 177)
  ctx.rotate(-.13)
  const corona = ctx.createRadialGradient(0, 0, 39, 0, 0, 128)
  corona.addColorStop(0, '#111122')
  corona.addColorStop(.10, '#ffeac0')
  corona.addColorStop(.14, '#f7ac68')
  corona.addColorStop(.35, '#a6533544')
  corona.addColorStop(1, '#462f4a00')
  ctx.fillStyle = corona
  ctx.fillRect(-128, -128, 256, 256)
  ctx.fillStyle = '#080b15'
  ctx.beginPath()
  ctx.arc(0, 0, 42, 0, Math.PI * 2)
  ctx.fill()
  for (let i = 0; i < 45; i++) {
    ctx.beginPath()
    ctx.strokeStyle = 'rgba(255,' + Math.round(138 + noise() * 100) + ',132,' + (.04 + noise() * .24) + ')'
    ctx.ellipse(0, 7, 65 + i * 3, 3 + noise() * 8, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  const texture = new T.CanvasTexture(frame)
  texture.colorSpace = T.SRGBColorSpace
  const projection = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide })
  const positions: number[] = [], uv: number[] = []
  function strip(x: number, z: number, nextX: number, nextZ: number, u: number, nextU: number, low: number, high: number) {
    positions.push(x, low, z, nextX, low, nextZ, nextX, high, nextZ, x, low, z, nextX, high, nextZ, x, high, z)
    uv.push(u, 0, nextU, 0, nextU, 1, u, 0, nextU, 1, u, 1)
  }
  for (let i = 0; i < 32; i++) {
    const x = -14.8 + i * 29.6 / 32, next = x + 29.6 / 32
    strip(x, -9.2 + x * x / 130, next, -9.2 + next * next / 130, .23 + .54 * i / 32, .23 + .54 * (i+1) / 32, 1.75, 11.45)
  }
  strip(-17.3, 12, -17.3, -7.4, 0, .23, 3.6, 9.8)
  strip(17.3, -7.4, 17.3, 12, .77, 1, 3.6, 9.8)
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  scene.add(new T.Mesh(shape, projection))
  return texture
}
