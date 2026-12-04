import * as T from 'three'
import type { VenueLayout } from './layout'
import { afternoonSun, towerPositions } from './sightline'

export function addLighting(scene: T.Scene, kind: VenueLayout['kind']) {
  const outdoor = kind === 'football' || kind === 'cricket'
  const ambient = new T.HemisphereLight('#c9e6ff', '#665d56', 1.55)
  const sun = new T.DirectionalLight('#ffdbab', 2.6)
  sun.position.fromArray(afternoonSun).multiplyScalar(195)
  scene.add(ambient, sun)
  sun.castShadow = outdoor
  Object.assign(sun.shadow.camera, { left: -125, right: 125, top: 120, bottom: -120, far: 365 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .09
  sun.shadow.bias = -.00022
  if (!outdoor) {
    ambient.color.set('#ced5eb'); ambient.groundColor.set('#765c59')
    ambient.intensity = 1.45
    sun.position.set(0, 12, -15); sun.color.set('#ffcaa4'); sun.intensity = 1.3
    if (kind === 'arena') {
      const spot = new T.SpotLight('#ffeac9', 1800, 40, .34, .44)
      spot.position.set(-7, 17, -6)
      spot.target.position.set(0, 1.4, -15)
      scene.add(spot, spot.target)
    }
    scene.background = new T.Color('#07080c')
    return { setNight: (_night: boolean) => {}, setInterior: (_interior:boolean) => {}, dispose: () => {} }
  }
  const sky = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { night: { value: 0 }, sunDir: { value: new T.Vector3(...afternoonSun) } },
    vertexShader: 'varying vec3 direction; void main(){direction=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
    fragmentShader: `
      uniform float night; uniform vec3 sunDir; varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float h = pow(clamp(d.y,0.,1.),.6);
        vec3 horizon = mix(vec3(.96,.69,.45),vec3(.075,.11,.19),night);
        vec3 zenith = mix(vec3(.19,.48,.81),vec3(.005,.012,.04),night);
        float facing = max(0.,dot(d,sunDir));
        vec3 light = vec3(1.,.62,.25) * (.45*pow(facing,18.) + 2.*pow(facing,380.) + 4.*smoothstep(.9996,.9999,facing));
        gl_FragColor = vec4(mix(horizon,zenith,h) + (1.-night)*light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(520, 64, 24), sky)
  scene.add(dome)
  const rig = new T.Group()
  const up = new T.Vector3(0, 1, 0)
  const coneMaterial = new T.MeshBasicMaterial({ color: '#d1e1ff', transparent: true, opacity: .027, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending })
  for (const [x, y, z] of towerPositions(kind)) {
    const spot = new T.SpotLight('#e4efff', 50000, 290, .72, .38, 2)
    spot.position.set(x, y, z)
    spot.target.position.set(x * .23, 0, z * .23)
    const axis = spot.position.clone().sub(spot.target.position)
    const beam = new T.Mesh(new T.ConeGeometry(axis.length() * .2, axis.length(), 24, 1, true), coneMaterial)
    beam.position.copy(spot.position).lerp(spot.target.position, .5)
    beam.quaternion.setFromUnitVectors(up, axis.normalize())
    rig.add(spot, spot.target, beam)
  }
  scene.add(rig)
  scene.background = new T.Color('#07080c')
  return {
    setInterior(interior: boolean) { dome.visible = interior },
    setNight(night: boolean) {
      rig.visible = night
      sun.visible = !night
      ambient.intensity = night ? .58 : 1.4
      ambient.color.set(night ? '#aec3ed' : '#d3e9ff')
      sky.uniforms.night.value = night ? 1 : 0
    },
    dispose() { sun.shadow.dispose() },
  }
}
