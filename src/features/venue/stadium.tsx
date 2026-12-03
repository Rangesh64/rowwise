'use client'

import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { addArchitecture } from './architecture'
import { seats as northline, type Seat } from './geometry'
import type { VenueLayout } from './layout'

type Status = 'available' | 'held' | 'booked' | 'locked'
type Props = {
  layout?: VenueLayout
  venueSlug?: string
  lighting?: boolean
  resetKey?: number
  selected?: Seat
  picks: string[]
  viewpoint: boolean
  seatStatus: (id: string) => Status
  onPick: (seat: Seat) => void
}
const palette = {
  available: '#71a493', held: '#efaa60', booked: '#414a53', locked: '#706c7c', selected: '#deff6d',
}

export default function Stadium(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef(props)
  const invalidate = useRef<() => void>(() => {})
  const [failed, setFailed] = useState(false)
  useEffect(() => { live.current = props; invalidate.current() }, [props])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const layout = props.layout
    const seats = layout?.seats ?? northline
    const kind = layout?.kind ?? 'football'
    const venue = props.venueSlug ?? (seats[0].id.startsWith('an-afternoon-at-lords:') ? 'lords' : kind)
    const indoor = kind === 'cinema' || kind === 'arena'
    const target = new T.Vector3(...(layout?.target ?? [0, .7, 0] as const))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let renderer: T.WebGLRenderer
    try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) }
    catch { setFailed(true); return }
    setFailed(false)
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1))
    const canvas = renderer.domElement
    canvas.style.touchAction = 'none'
    canvas.style.overscrollBehavior = 'contain'
    canvas.setAttribute('aria-hidden', 'true')
    element.appendChild(canvas)
    const scene = new T.Scene()
    const sky = new T.HemisphereLight('#fff0d9', '#333c45', 1.7)
    const sun = new T.DirectionalLight('#ffedc6', 2)
    scene.add(sky, sun)
    addArchitecture(scene, kind, venue, seats)
    const material = new T.MeshStandardMaterial({ roughness: .72 })
    const chairs = new T.InstancedMesh(new T.BoxGeometry(1.15, .47, .8), material, seats.length)
    const backs = new T.InstancedMesh(new T.BoxGeometry(1.14, .65, .17), material, seats.length)
    chairs.frustumCulled = backs.frustumCulled = false
    scene.add(chairs, backs)

    const camera = new T.PerspectiveCamera(43, 1, .12, 420)
    const home = indoor ? new T.Vector3(50, 58, kind === 'cinema' ? 76 : 105) : new T.Vector3(91, 86, 98)
    const pivot = new T.Vector3(0, indoor ? 4 : 2, indoor ? 6 : 0)
    const controls = new OrbitControls(camera, canvas)
    controls.target.copy(pivot)
    controls.cursor.copy(pivot)
    controls.maxTargetRadius = indoor ? 21 : 37
    controls.minDistance = 12
    controls.maxDistance = 240
    controls.maxPolarAngle = Math.PI * .48
    controls.enableDamping = !reduced
    controls.dampingFactor = .13
    controls.zoomSpeed = .82
    camera.position.copy(home)
    controls.update()
    controls.saveState()

    const positions = seats.map(seat => {
      const [x, , z] = seat.position
      const angle = Math.atan2(target.x - x, target.z - z)
      return { angle, backX: x - Math.sin(angle) * .36, backZ: z - Math.cos(angle) * .36 }
    })
    const heights = new Float32Array(seats.length)
    const statuses: (keyof typeof palette)[] = []
    const colors = Object.fromEntries(Object.entries(palette).map(([key, color]) => [key, new T.Color(color)]))
    const dummy = new T.Object3D()
    const updateChair = (i: number, height: number) => {
      const seat = seats[i], { angle, backX, backZ } = positions[i]
      const [x, y, z] = seat.position
      dummy.rotation.set(0, angle, 0)
      dummy.position.set(x, y + height, z)
      dummy.updateMatrix()
      chairs.setMatrixAt(i, dummy.matrix)
      dummy.position.set(backX, y + .45 + height, backZ)
      dummy.updateMatrix()
      backs.setMatrixAt(i, dummy.matrix)
    }
    positions.forEach((_, i) => updateChair(i, 0))
    chairs.instanceMatrix.setUsage(T.DynamicDrawUsage)
    backs.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const lifts = new Map<number, number>()
    let prior: Props | undefined
    let priorLight: boolean | undefined
    let resetKey = props.resetKey
    let inside = ''
    let moving = false
    let yaw = 0, pitch = 0
    let visible = true, disposed = false, frame = 0
    let lastTime = 0
    const destination = new T.Vector3()
    const aim = new T.Vector3()
    const returnPosition = home.clone()
    const returnTarget = pivot.clone()
    const lookMatrix = new T.Matrix4()
    const orientation = new T.Quaternion()

    function request() {
      if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(draw)
    }
    function draw(time: number) {
      frame = 0
      const dt = Math.min(.06, Math.max(.008, (time - lastTime) / 1000))
      lastTime = time
      const blend = reduced ? 1 : 1 - Math.exp(-dt * 11)
      const state = live.current
      if (prior !== state) {
        let recolor = false
        const selected = new Set(state.picks)
        if (state.selected) selected.add(state.selected.id)
        seats.forEach((seat, i) => {
          const status = selected.has(seat.id) ? 'selected' : state.seatStatus(seat.id)
          if (statuses[i] !== status) {
            statuses[i] = status
            chairs.setColorAt(i, colors[status])
            backs.setColorAt(i, colors[status])
            recolor = true
          }
          const lift = !state.viewpoint && status === 'selected' ? .72 : 0
          if (Math.abs(heights[i] - lift) > .001) lifts.set(i, lift)
          else lifts.delete(i)
        })
        if (recolor) for (const mesh of [chairs, backs]) mesh.instanceColor!.needsUpdate = true
        prior = state
      }
      const lighting = state.lighting ?? false
      if (lighting !== priorLight) {
        const dusk = venue === 'chinnaswamy' && lighting
        const glare = venue === 'lords' && lighting
        const backdrop = indoor ? '#1d2430' : dusk ? '#263544' : glare ? '#c6ad83' : '#9faeac'
        renderer.setClearColor(backdrop)
        scene.fog = new T.Fog(backdrop, 195, 375)
        sun.color.set(indoor ? '#ffbe87' : glare ? '#ffc476' : dusk ? '#e0ebff' : '#fff1ce')
        sun.intensity = indoor ? 1.45 : glare ? 2.9 : 2.05
        sky.intensity = indoor ? 1.22 : dusk ? 1.48 : 1.75
        sun.position.set(glare ? 80 : -42, glare ? 15 : 75, 28)
        priorLight = lighting
      }
      if (state.resetKey !== resetKey) {
        resetKey = state.resetKey
        moving = false
        inside = ''
        controls.enabled = true
        controls.reset()
        returnPosition.copy(home)
        returnTarget.copy(pivot)
      }
      const selected = state.viewpoint ? state.selected : undefined
      if ((selected?.id ?? '') !== inside) {
        if (selected && !inside) {
          returnPosition.copy(camera.position)
          returnTarget.copy(controls.target)
        }
        inside = selected?.id ?? ''
        controls.enabled = false
        moving = true
        if (selected) {
          destination.fromArray(selected.position)
          destination.y += 1.18
          const dx = target.x - destination.x, dz = target.z - destination.z
          yaw = Math.atan2(dx, dz)
          pitch = Math.atan2(target.y - destination.y, Math.hypot(dx, dz))
        } else destination.copy(returnPosition)
      }
      if (moving) {
        camera.position.lerp(destination, blend)
        if (camera.position.distanceToSquared(destination) < .01) {
          camera.position.copy(destination)
          moving = false
          controls.enabled = !selected
          if (!selected) controls.target.copy(returnTarget)
        }
      }
      if (selected || moving) {
        if (selected) {
          aim.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
          aim.add(camera.position)
        } else aim.copy(returnTarget)
        lookMatrix.lookAt(camera.position, aim, camera.up)
        orientation.setFromRotationMatrix(lookMatrix)
        camera.quaternion.slerp(orientation, moving ? blend : 1)
      } else controls.update(dt)

      if (lifts.size) {
        for (const [i, goal] of lifts) {
          let height = heights[i] + (goal - heights[i]) * blend
          if (Math.abs(height - goal) < .008) { height = goal; lifts.delete(i) }
          heights[i] = height
          updateChair(i, height)
        }
        chairs.instanceMatrix.needsUpdate = backs.instanceMatrix.needsUpdate = true
      }
      renderer.render(scene, camera)
      if (moving || lifts.size) request()
    }
    invalidate.current = request
    controls.addEventListener('change', request)
    const resize = new ResizeObserver(() => {
      const width = Math.max(1, element.clientWidth), height = Math.max(1, element.clientHeight)
      camera.aspect = width / height
      camera.fov = camera.aspect < 1 ? 58 : 43
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      request()
    })
    resize.observe(element)
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) request() })
    visibility.observe(element)
    document.addEventListener('visibilitychange', request)
    const active = new Set<number>()
    let press: { id: number; x: number; y: number } | undefined
    let look: typeof press
    const ray = new T.Raycaster()
    const pointer = new T.Vector2()
    const down = (event: PointerEvent) => {
      active.add(event.pointerId)
      press = active.size === 1 && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined
      if (inside && press) {
        look = { ...press }
        canvas.setPointerCapture(event.pointerId)
      } else look = undefined
    }
    const move = (event: PointerEvent) => {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 6) press = undefined
      if (look?.id !== event.pointerId) return
      yaw -= (event.clientX - look.x) * .005
      pitch = T.MathUtils.clamp(pitch + (event.clientY - look.y) * .005, -1.45, 1.45)
      look.x = event.clientX
      look.y = event.clientY
      request()
    }
    const cancel = (event: PointerEvent) => { active.delete(event.pointerId); press = undefined; look = undefined }
    const up = (event: PointerEvent) => {
      const tap = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6
      cancel(event)
      if (!tap || inside || moving) return
      const bounds = canvas.getBoundingClientRect()
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2)
      ray.setFromCamera(pointer, camera)
      const hit = ray.intersectObjects([chairs, backs])[0]
      if (hit?.instanceId !== undefined) live.current.onPick(seats[hit.instanceId])
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', cancel)
    request()
    return () => {
      disposed = true
      invalidate.current = () => {}
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', request)
      resize.disconnect()
      visibility.disconnect()
      controls.removeEventListener('change', request)
      controls.dispose()
      const materials = new Set<T.Material>()
      scene.traverse(object => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose()
          for (const mat of [object.material].flat()) materials.add(mat)
        }
      })
      materials.forEach(mat => mat.dispose())
      chairs.dispose()
      backs.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [props.layout, props.venueSlug])

  return <div className="stadium-canvas" ref={host}>{failed && <p className="scene-error">This device could not open the 3D venue. Use the 2D map to choose seats.</p>}</div>
}
