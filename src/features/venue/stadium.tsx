'use client'

import { useEffect, useRef, useState } from 'react'
import { eventVenue, formatPrice, getEvent } from '../discovery/catalog'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addLighting } from './illumination'
import { addProjection } from './projection'
import { eyeOffset } from './sightline'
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
  onHover?: (seat?: Seat) => void
  holdTime?: (id: string) => string | undefined
  wishlist?: readonly string[]
  reveal?: {id:string}
}
const palette = {
  available: '#22c55e', held: '#d97706', booked: '#334155', locked: '#64748b', selected: '#e11d48',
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
    const event = getEvent(seats[0].id.includes(':') ? seats[0].id.split(':')[0] : 'northline-derby')
    const venue = props.venueSlug ?? (event ? eventVenue(event).slug : kind)
    const currency = event ? eventVenue(event).currency : 'INR'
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
    renderer.shadowMap.enabled = !indoor
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
    const lights = addLighting(scene, kind)
    const roof = addArchitecture(scene, kind, venue, seats)
    const tooltip = document.createElement('div')
    tooltip.className = 'venue-tooltip'
    tooltip.hidden = true
    element.appendChild(tooltip)
    let hovered = -1
    const projection = kind === 'cinema' ? addProjection(scene) : undefined
    const cinema = kind === 'cinema'
    const material = new T.MeshStandardMaterial({ roughness: .76 })
    const chairs = new T.InstancedMesh(new RoundedBoxGeometry(cinema ? .5 : .64, cinema ? .19 : .15, .54, 1, .065), material, seats.length)
    const backs = new T.InstancedMesh(new RoundedBoxGeometry(cinema ? .53 : .66, cinema ? .68 : .43, cinema ? .16 : .1, 1, .06), material, seats.length)
    chairs.receiveShadow = backs.receiveShadow = true
    chairs.frustumCulled = backs.frustumCulled = false
    scene.add(chairs, backs)

    const camera = new T.PerspectiveCamera(62, 1, .06, 800)
    const home = new T.Vector3()
    const radius = kind === 'cricket' ? 113 : kind === 'football' ? 86 : cinema ? 24 : 59
    const pivot = new T.Vector3(0, indoor ? 4 : 5, cinema ? 5 : 0)
    const direction = new T.Vector3(.55, .86, 1).normalize()
    home.copy(pivot).addScaledVector(direction, radius * 1.83)
    const controls = new OrbitControls(camera, canvas)
    controls.target.copy(pivot)
    controls.cursor.copy(pivot)
    controls.maxTargetRadius = indoor ? 21 : 37
    controls.minDistance = 12
    controls.maxDistance = radius * 5
    controls.maxPolarAngle = Math.PI * .48
    controls.enableDamping = !reduced
    controls.dampingFactor = .13
    controls.zoomSpeed = .82
    camera.position.copy(home)
    controls.update()
    controls.saveState()

    const positions = seats.map(seat => {
      const [x, , z] = seat.position
      const angle = Math.atan2(cinema ? 0 : target.x - x, cinema ? -1 : target.z - z)
      return { angle, backX: x - Math.sin(angle) * .24, backZ: z - Math.cos(angle) * .24 }
    })
    const heights = new Float32Array(seats.length)
    const statuses: (keyof typeof palette)[] = []
    const colors = Object.fromEntries(Object.entries(palette).map(([key, color]) => [key, new T.Color(color)]))
    const available = new T.Color(palette.available)
    const dummy = new T.Object3D()
    const updateChair = (i: number, height: number) => {
      const seat = seats[i], { angle, backX, backZ } = positions[i]
      const [x, y, z] = seat.position
      dummy.rotation.set(0, angle, 0)
      dummy.position.set(x, y + height, z)
      dummy.updateMatrix()
      chairs.setMatrixAt(i, dummy.matrix)
      dummy.position.set(backX, y + (cinema ? .3 : .25) + height, backZ)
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
    let revealed = props.reveal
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
      if (state.reveal !== revealed) {
        revealed = state.reveal
        const targetSeat = state.selected
        if (revealed && targetSeat && !state.viewpoint && !inside && !moving) {
          const centre = new T.Vector3(...targetSeat.position).lerp(pivot,.55)
          camera.position.add(centre.clone().sub(controls.target))
          controls.target.copy(centre)
          controls.update()
        }
      }
      if (prior !== state) {
        if (roof.visible !== state.viewpoint) {
          roof.visible = state.viewpoint
          lights.setInterior(state.viewpoint)
          renderer.shadowMap.needsUpdate = true
        }
        let recolor = false
        const selected = new Set(state.picks)
        if (state.selected) selected.add(state.selected.id)
        seats.forEach((seat, i) => {
          const status = selected.has(seat.id) || i === hovered ? 'selected' : state.seatStatus(seat.id)
          if (statuses[i] !== status) {
            statuses[i] = status
            const tint = status === 'available' ? available : colors[status]
            chairs.setColorAt(i, tint)
            backs.setColorAt(i, tint)
            recolor = true
          }
          const lift = !state.viewpoint && selected.has(seat.id) ? .72 : 0
          if (Math.abs(heights[i] - lift) > .001) lifts.set(i, lift)
          else lifts.delete(i)
        })
        if (recolor) for (const mesh of [chairs, backs]) mesh.instanceColor!.needsUpdate = true
        prior = state
      }
      const lighting = state.lighting ?? false
      if (lighting !== priorLight) {
        lights.setNight(lighting)
        renderer.shadowMap.needsUpdate = true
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
          destination.y += eyeOffset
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
      if (hovered >= 0 && !tooltip.hidden) {
        const seat = seats[hovered]
        const time = state.holdTime?.(seat.id)
        const saved = state.wishlist?.includes(seat.id) ? '♥ ' : ''
        tooltip.textContent = `${saved}Sec ${seat.section} · Row ${seat.row} · Seat ${seat.number} · ${formatPrice(seat.price,currency)}${time ? ' · Held · '+time+' left' : ''}`
      }
      renderer.render(scene, camera)
      if (moving || lifts.size) request()
    }
    invalidate.current = request
    controls.addEventListener('change', request)
    const resize = new ResizeObserver(() => {
      const width = Math.max(1, element.clientWidth), height = Math.max(1, element.clientHeight)
      camera.aspect = width / height
      const fit = 1.02 * radius / Math.sin(T.MathUtils.degToRad(31)) / Math.min(1, camera.aspect)
      const atHome = camera.position.distanceToSquared(home) < .01 && !inside
      home.copy(pivot).addScaledVector(direction, fit)
      controls.position0.copy(home)
      if (atHome) { camera.position.copy(home); controls.update() }
      if (returnTarget.distanceToSquared(pivot) < .01) returnPosition.copy(home)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      request()
    })
    resize.observe(element)
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) request() })
    visibility.observe(element)
    document.addEventListener('visibilitychange', request)
    const active = new Set<number>()
    let press: { id: number; x: number; y: number; at: number } | undefined
    let look: typeof press
    const ray = new T.Raycaster()
    const pointer = new T.Vector2()
    const projected = new T.Vector3()
    function pick(event: PointerEvent) {
      const bounds = canvas.getBoundingClientRect()
      const x = event.clientX - bounds.left, y = event.clientY - bounds.top
      pointer.set(x / bounds.width * 2 - 1, 1 - y / bounds.height * 2)
      ray.setFromCamera(pointer, camera)
      const direct = ray.intersectObjects([chairs, backs], false)[0]?.instanceId
      if (direct !== undefined) return direct
      let nearest = event.pointerType === 'touch' ? 30 : 24
      let index = -1
      seats.forEach((seat, i) => {
        projected.fromArray(seat.position)
        projected.y += heights[i] + .22
        projected.project(camera)
        if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) return
        const distance = Math.hypot((projected.x + 1) * bounds.width / 2 - x, (1 - projected.y) * bounds.height / 2 - y)
        if (distance < nearest) { nearest = distance; index = i }
      })
      return index
    }
    function hover(index: number) {
      if (hovered !== index) { hovered = index; live.current.onHover?.(seats[index]); prior = undefined; request() }
      canvas.style.cursor = index < 0 ? 'grab' : 'pointer'
      tooltip.hidden = index < 0
    }
    const clearHover = () => hover(-1)
    const down = (event: PointerEvent) => {
      active.add(event.pointerId)
      clearHover()
      press = active.size === 1 && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp } : undefined
      if (inside && press) {
        look = { ...press }
        canvas.setPointerCapture(event.pointerId)
      } else look = undefined
    }
    const move = (event: PointerEvent) => {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) press = undefined
      if (!active.size && !inside && !moving && event.pointerType === 'mouse') {
        const index = pick(event)
        hover(index)
        if (index >= 0) {
          const seat = seats[index]
          tooltip.textContent = `Sec ${seat.section} · Row ${seat.row} · Seat ${seat.number} · ${formatPrice(seat.price,currency)}`
          tooltip.style.left = Math.min(canvas.clientWidth - tooltip.offsetWidth - 8, Math.max(8, event.offsetX + 12)) + 'px'
          tooltip.style.top = Math.max(8, event.offsetY - 42) + 'px'
        }
      }
      if (look?.id !== event.pointerId) return
      yaw -= (event.clientX - look.x) * .005
      pitch = T.MathUtils.clamp(pitch + (event.clientY - look.y) * .005, -1.45, 1.45)
      look.x = event.clientX
      look.y = event.clientY
      request()
    }
    const cancel = (event: PointerEvent) => { active.delete(event.pointerId); press = undefined; look = undefined }
    const up = (event: PointerEvent) => {
      const tap = press?.id === event.pointerId && event.timeStamp - press.at < 400 && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 9
      cancel(event)
      if (!tap || inside || moving) return
      const index = pick(event)
      if (index >= 0) live.current.onPick(seats[index])
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('pointerleave', clearHover)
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
      projection?.dispose()
      lights.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      tooltip.remove()
    }
  }, [props.layout, props.venueSlug])

  return <div className="stadium-canvas" ref={host}>{failed && <p className="scene-error">This device could not open the 3D venue. Use the 2D map to choose seats.</p>}</div>
}
