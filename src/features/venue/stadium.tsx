'use client'

import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { bowl, seats as defaultSeats, type Seat } from './geometry'

type Props = {
  layout?: import('./layout').VenueLayout
  resetKey?: number
  selected: Seat | undefined
  picks: string[]
  viewpoint: boolean
  seatStatus: (id: string) => 'available' | 'held' | 'booked' | 'locked'
  onPick: (seat: Seat) => void
}

const overview = new T.Vector3(97, 83, 89)
const center = new T.Vector3(0, 0, 0)
const dummy = new T.Object3D()
const colors = {
  available: new T.Color('#829782'),
  held: new T.Color('#e5a357'),
  booked: new T.Color('#46594e'),
  locked: new T.Color('#796f69'),
  selected: new T.Color('#d9ff68'),
}

function createStadium(scene: T.Scene, layout?: import('./layout').VenueLayout) {
  const seats = layout?.seats ?? defaultSeats
  const kind = layout?.kind ?? 'football'
  const material = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.88 })
  const concrete = material('#33483e')
  const riser = material('#25362e')
  const pitch = material('#527454')
  const alternate = material('#607f5b')
  const paint = new T.MeshBasicMaterial({ color: '#c1cead' })
  const soil = material('#162721')
  const chairGeometry = new T.BoxGeometry(1.18, 0.52, 0.79)
  const backGeometry = new T.BoxGeometry(1.18, 0.59, 0.18)
  const chairMaterial = material('#ffffff')
  const bottoms = new T.InstancedMesh(chairGeometry, chairMaterial, seats.length)
  const backs = new T.InstancedMesh(backGeometry, chairMaterial, seats.length)
  bottoms.frustumCulled = false
  backs.frustumCulled = false
  scene.add(bottoms, backs)

  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: T.Material) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    mesh.position.set(x, y, z)
    scene.add(mesh)
  }
  const stripe = (x: number, z: number, w: number, d: number) => box(x, 0.043, z, w, 0.018, d, paint)
  box(0, -0.72, 0, 180, 1.2, 190, soil)
  if (kind === 'football') {
  box(0, -0.10, 0, 63, 0.22, 91, concrete)
  for (let i = 0; i < 10; i++) box(0, 0.025, -41.4 + i * 9.2, 58, 0.02, 9.2, i % 2 ? pitch : alternate)
  stripe(0, 0, 54, 0.18)
  for (const sign of [-1, 1]) {
    stripe(sign * 27, 0, 0.18, 86)
    stripe(0, sign * 43, 54, 0.18)
    stripe(0, sign * 31, 31, 0.18)
    stripe(0, sign * 38, 13, 0.18)
    for (const x of [-1, 1]) {
      stripe(x * 15.5, sign * 37, 0.18, 12)
      stripe(x * 6.5, sign * 40.5, 0.18, 5)
      box(x * 3.6, 1.05, sign * 43.2, 0.14, 2.1, 0.14, paint)
    }
    box(0, 2.1, sign * 43.2, 7.3, 0.14, 0.14, paint)
  }
  const ring = new T.Mesh(new T.RingGeometry(6.8, 6.98, 64), paint)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.061
  scene.add(ring)
  const led = new T.MeshBasicMaterial({ color: '#accb75' })
  for (const x of [-29, 29]) {
    for (let i = 0; i < 8; i++) box(x, 0.55, -38.5 + i * 11, 0.17, 0.32, 8.9, led)
  }

  }
  if (kind === 'cricket') {
    const turf = new T.Mesh(new T.CylinderGeometry(39,39,.2,96),pitch)
    turf.scale.z=1.18; scene.add(turf)
    box(0,.15,0,3,.1,20,material('#c3ad7b'))
    for(const z of [-9,9]) {
      stripe(0,z,5,.15)
      for(const x of [-.3,0,.3]) box(x,.65,z,.09,1,.09,paint)
    }
    const boundary=new T.Mesh(new T.RingGeometry(37.5,37.7,96),paint)
    boundary.rotation.x=-Math.PI/2;boundary.scale.y=1.18;boundary.position.y=.15;scene.add(boundary)
  }
  if(kind === 'cinema' || kind === 'arena') {
    const cinema=kind==='cinema'
    box(0,cinema?8:1,-15,cinema?58:36,cinema?22:2,cinema?1:18,material(cinema?'#d3dfd4':'#876f59'))
    if(cinema) {box(0,8,-14.4,53,17,.1,new T.MeshBasicMaterial({color:'#eee9da'}))}
    else {box(0,9,-24,45,14,1,material('#23252c'));box(0,2.7,-12,.4,2.2,.4,steelMaterial())}
    for(const seat of seats.filter(seat=>seat.number===8)) {
      box(seat.position[0],seat.position[1]-.6,seat.position[2],23,.7,2.1,concrete)
    }
    function steelMaterial(){return material('#c9c8bd')}
  }
  const venueBowl = kind==='cricket' ? (angle:number,row:number):[number,number,number]=>[Math.cos(angle)*(41+row*1.65),.9+row*.75,Math.sin(angle)*(48+row*1.65)] : bowl
  const strip = (a: number, b: number, inner: number, outer: number, low: number, high: number, mat: T.Material) => {
    const positions: number[] = []
    for (let i = 0; i < 32; i++) {
      const start = a + (b - a) * i / 32
      const end = a + (b - a) * (i + 1) / 32
      const p = venueBowl(start, inner), q = venueBowl(end, inner), r = venueBowl(start, outer), s = venueBowl(end, outer)
      positions.push(...[p, r, q, q, r, s].flatMap(v => [v[0], v === p || v === q ? low : high, v[2]]))
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.computeVertexNormals()
    scene.add(new T.Mesh(geo, mat))
  }
  concrete.side = T.DoubleSide
  riser.side = T.DoubleSide
  if(kind==='football'||kind==='cricket') for (let section = 0; section < 8; section++) {
    const a = (section - 0.46) * Math.PI / 4, b = (section + 0.46) * Math.PI / 4
    for (let row = 0; row < 8; row++) {
      const height = venueBowl(0, row)[1] - 0.34
      strip(a, b, row - 0.51, row + 0.51, height, height, concrete)
      strip(a, b, row - 0.51, row - 0.51, height - 0.64, height, riser)
    }
    strip(a, b, 7.5, 8.8, 5.04, 5.04, riser)
    strip(a, b, 8.8, 8.8, -0.2, 5.2, concrete)
    strip(a, b, 8.75, 8.89, 5.22, 5.22, concrete)
  }
  const steel = material('#899788')
  const lamps = new T.MeshBasicMaterial({color: '#fff1bf'})
  if(kind==='football'||kind==='cricket') for (const x of [-46,46]) for (const z of [-50,50]) {
    for (const offset of [-0.65,0.65]) box(x+offset,8,z,0.22,16,0.24,steel)
    for (let level=2; level<16; level+=2) box(x,level,z,1.5,0.15,0.24,steel)
    box(x,16,z,5.8,1.5,0.55,concrete)
    for (let lamp=0; lamp<6; lamp++) box(x-2.3+lamp*0.92,16,z-Math.sign(z)*0.3,0.68,0.84,0.1,lamps)
  }
  return { bottoms, backs }
}

export default function Stadium(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  const [failed, setFailed] = useState(false)
  useEffect(() => { current.current = props }, [props])

  useEffect(() => {
    const element = host.current
    if (!element) return
    let renderer: T.WebGLRenderer
    try { renderer = new T.WebGLRenderer({ antialias: true }) }
    catch { setFailed(true); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    renderer.setClearColor('#14241e')
    element.appendChild(renderer.domElement)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    const scene = new T.Scene()
    scene.fog = new T.Fog('#14241e', 147, 250)
    scene.add(new T.HemisphereLight('#e4f0d3', '#26372d', 2))
    const sun = new T.DirectionalLight('#fff2cc', 2.25)
    sun.position.set(-40, 90, 23)
    scene.add(sun)
    const camera = new T.PerspectiveCamera(41, 1, 0.12, 350)
    camera.position.copy(overview)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = true
    controls.maxPolarAngle = Math.PI / 2.18
    controls.minDistance = 58
    controls.maxDistance = 228
    controls.update()

    const seats = props.layout?.seats ?? defaultSeats
    const target = new T.Vector3(...(props.layout?.target ?? [0,.7,0] as [number,number,number]))
    const { bottoms, backs } = createStadium(scene, props.layout)
    let prior: Props | undefined
    let lastSelection = ''
    const lift = new Float32Array(seats.length)
    const returnPosition = overview.clone()
    const goal = new T.Vector3()
    const aim = new T.Vector3()
    const direction = new T.Vector3()
    let moving = false
    let yaw = 0
    let pitch = 0
    let lookOrigin = 0
    let lookHeight = 0
    let lookPointer: { id: number; x: number; y: number } | undefined
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    function refreshSeats() {
      let dirty = false
      for (const [index, seat] of seats.entries()) {
        const selected = current.current.selected?.id === seat.id || current.current.picks.includes(seat.id)
        const targetLift = selected && !current.current.viewpoint ? 0.83 : 0
        const status = selected ? 'selected' : current.current.seatStatus(seat.id)
        const next = reducedMotion || Math.abs(lift[index] - targetLift) < 0.012 ? targetLift : lift[index] + (targetLift - lift[index]) * 0.22
        if (prior === current.current && lift[index] === next) continue
        lift[index] = next
        const [x, y, z] = seat.position
        direction.set(target.x-x, 0, target.z-z).normalize()
        dummy.rotation.set(0, Math.atan2(direction.x, direction.z), 0)
        dummy.position.set(x, y + next, z)
        dummy.updateMatrix()
        bottoms.setMatrixAt(index, dummy.matrix)
        dummy.position.set(x - direction.x * 0.36, y + 0.45 + next, z - direction.z * 0.36)
        dummy.updateMatrix()
        backs.setMatrixAt(index, dummy.matrix)
        bottoms.setColorAt(index, colors[status])
        backs.setColorAt(index, colors[status])
        dirty = true
      }
      if (dirty) {
        for (const mesh of [bottoms, backs]) {
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
      }
      prior = current.current
    }

    function fit() {
      if (!element) return
      const width = element.clientWidth, height = Math.max(1, element.clientHeight)
      camera.aspect = width / height
      camera.fov = camera.aspect < 1 ? 56 : 41
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }

    const observer = new ResizeObserver(fit)
    observer.observe(element)
    fit()
    const ray = new T.Raycaster()
    let pointerStart = new T.Vector2()
    const down = (event: PointerEvent) => {
      pointerStart.set(event.clientX, event.clientY)
      if (current.current.viewpoint && !moving) {
        lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
        renderer.domElement.setPointerCapture(event.pointerId)
      }
    }
    const look = (event: PointerEvent) => {
      if (!lookPointer || lookPointer.id !== event.pointerId) return
      yaw -= (event.clientX - lookPointer.x) * 0.006
      pitch = T.MathUtils.clamp(pitch + (event.clientY - lookPointer.y) * 0.006, -1.15, 1.15)
      lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }
    const stopLook = () => { lookPointer = undefined }
    const up = (event: PointerEvent) => {
      stopLook()
      if (current.current.viewpoint || moving || pointerStart.distanceTo(new T.Vector2(event.clientX, event.clientY)) > 5) return
      const bounds = renderer.domElement.getBoundingClientRect()
      ray.setFromCamera(new T.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2), camera)
      const hit = ray.intersectObjects([bottoms, backs])[0]
      if (hit?.instanceId !== undefined) current.current.onPick(seats[hit.instanceId])
    }
    renderer.domElement.addEventListener('pointerdown', down)
    renderer.domElement.addEventListener('pointerup', up)
    renderer.domElement.addEventListener('pointermove', look)
    renderer.domElement.addEventListener('pointercancel', stopLook)
    renderer.setAnimationLoop(() => {
      const seat = current.current.viewpoint ? current.current.selected : undefined
      const key = seat?.id ?? ''
      if (key !== lastSelection) {
        if (seat && !lastSelection) returnPosition.copy(camera.position)
        lastSelection = key
        moving = true
        controls.enabled = false
        if (seat) {
          const [x, y, z] = seat.position
          goal.set(x * 0.992, y + 1.18, z * 0.992)
          aim.copy(target)
          lookOrigin = Math.atan2(target.x-goal.x, target.z-goal.z)
          lookHeight = Math.atan2(target.y - goal.y, Math.hypot(target.x-goal.x, target.z-goal.z))
          yaw = 0
          pitch = 0
        } else {
          goal.copy(returnPosition)
          aim.copy(center)
        }
      }
      if (moving) {
        camera.position.lerp(goal, reducedMotion ? 1 : 0.095)
        if (camera.position.distanceTo(goal) < 0.12) {
          camera.position.copy(goal)
          moving = false
          controls.enabled = !seat
        }
        camera.lookAt(aim)
      } else if (seat) {
        const elevation = T.MathUtils.clamp(lookHeight + pitch, -1.3, 1.3)
        const angle = lookOrigin + yaw
        aim.set(
          camera.position.x + Math.sin(angle) * Math.cos(elevation),
          camera.position.y + Math.sin(elevation),
          camera.position.z + Math.cos(angle) * Math.cos(elevation),
        )
        camera.lookAt(aim)
      } else if (controls.enabled) controls.update()
      refreshSeats()
      renderer.render(scene, camera)
    })
    return () => {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      scene.traverse(object => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose()
          const mats = Array.isArray(object.material) ? object.material : [object.material]
          mats.forEach(mat => mat.dispose())
        }
      })
      bottoms.dispose()
      backs.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [props.layout, props.resetKey])

  return <div className="stadium-canvas" ref={host}>{failed && <p className="scene-error">3D is unavailable on this device. Choose a seat from the seat map.</p>}</div>
}
