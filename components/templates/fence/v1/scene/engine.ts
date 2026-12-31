import * as THREE from 'three'
import { createSky } from './garden'
import { createShapes } from './kit'
import { createMaterials } from './materials'

/**
 * Draws a scene on one canvas, only when something changes. The showroom and the yard both run on it.
 *
 * While something moves, each frame is drawn once with plain lighting. As soon as it is still, the same view is
 * drawn a few dozen more times with the sun and the sky slightly moved, and averaged. That gives soft shadows,
 * shade in the corners and clean edges, and then the drawing stops completely.
 */

export interface Pose {
  target: THREE.Vector3
  /** Around the target in degrees. 0 looks from the front, positive is to the right. */
  around: number
  above: number
  distance: number
}

export interface Limits {
  around: [number, number]
  above: [number, number]
  distance: [number, number]
}

const FRONT_LEFT: [number, number, number] = [-0.62, 0.66, 0.56]
const SUN_COLOR = new THREE.Color(1, 0.9, 0.735)
const SUN_POWER = 5.2
/** How much of the sky's light is traced with shadows once the view is still. */
const SKY_SHARE = 0.68

export interface EngineOptions {
  reducedMotion?: boolean
  /** The canvas stands in a page that scrolls, so the wheel is the page's. The buttons zoom. */
  page?: boolean
  onReady?: () => void
  onLost?: () => void
  onMove?: () => void
  /** A tap or click without a drag, in pixels on the canvas. */
  onTap?: (x: number, y: number) => void
  /** Moves the sky along with the camera, for scenes bigger than the sky. */
  farSky?: number
  /** Camera height angle for a canvas of this shape. */
  fov: (aspect: number) => number
  depth: [near: number, far: number]
  /** The part of the scene that throws and catches shadows. */
  shadow: { center: [number, number, number]; sun: number; sky: number; away: number; far: number }
  /** Where the sun stands, when not in the front left. */
  sun?: [number, number, number]
  /** Keeps a moved target inside the scene. Two fingers or the right mouse button only move it when this is set. */
  pan?: (target: THREE.Vector3) => void
}

export interface World {
  pose: Pose
  limits: Limits
  /** Moves whatever is in motion. True while something is. */
  animate: (now: number) => boolean
  /** After each drawn frame, for anything that has to follow the camera. */
  onFrame?: () => void
  dispose: () => void
}

export interface Shot {
  width: number
  height: number
  passes?: number
  /** Sets up the scene and the camera for this picture. */
  arrange: () => void
  /** Puts back what `arrange` changed. The camera is put back already. */
  restore: () => void
}

export type Engine = ReturnType<typeof createEngine>

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const clamp = (value: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, value))

export function clonePose(from: Pose): Pose {
  return { target: from.target.clone(), around: from.around, above: from.above, distance: from.distance }
}

export function createEngine(canvas: HTMLCanvasElement, options: EngineOptions) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700 || matchMedia('(pointer: coarse)').matches
  const reduced = Boolean(options.reducedMotion)
  const passes = small ? 32 : 64
  const SUN = new THREE.Vector3(...(options.sun ?? FRONT_LEFT)).normalize()

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const floats = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1.5, ...options.depth)
  const materials = createMaterials(renderer, small)
  const shapes = createShapes()

  // ---- Light ----
  const pmrem = new THREE.PMREMGenerator(renderer)
  const lightSky = createSky(true)
  const lightScene = new THREE.Scene()
  lightScene.add(lightSky)
  const environment = pmrem.fromScene(lightScene, 0, 0.1, 20)
  pmrem.dispose()
  scene.environment = environment.texture
  const sky = createSky(false)
  scene.add(sky)
  if (options.farSky) sky.scale.setScalar(options.farSky)

  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_POWER)
  const dome = new THREE.DirectionalLight(0xffffff, 0)
  for (const [light, half, map] of [[sun, options.shadow.sun, small ? 2048 : 4096], [dome, options.shadow.sky, small ? 768 : 1024]] as const) {
    light.castShadow = true
    light.shadow.mapSize.set(map, map)
    Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: options.shadow.far })
    light.shadow.bias = -0.0004
    light.shadow.normalBias = light === sun ? 0.012 : 0.03
    light.target.position.set(...options.shadow.center)
    scene.add(light, light.target)
  }
  dome.shadow.radius = 2
  // 1 at dusk: the sun is gone and the sky gives a little cool light.
  let dusk = 0
  const dim = (day: number, night: number) => day + (night - day) * dusk
  let world: World = { pose: { target: new THREE.Vector3(), around: 0, above: 0, distance: 1 }, limits: { around: [0, 0], above: [0, 0], distance: [1, 1] }, animate: () => false, dispose: () => undefined }
  let fixed: { eye: THREE.Vector3; target: THREE.Vector3 } | null = null

  function position(from: Pose) {
    const [a, b] = [THREE.MathUtils.degToRad(from.around), THREE.MathUtils.degToRad(from.above)]
    const at = new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(from.distance).add(from.target)
    at.y = Math.max(0.35, at.y)
    return at
  }

  // ---- Buffers ----
  const type = floats ? THREE.HalfFloatType : THREE.UnsignedByteType
  function buffers(width: number, height: number, samples: number) {
    const plain = { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
    return {
      live: new THREE.WebGLRenderTarget(width, height, { ...plain, depthBuffer: true, samples }),
      pass: new THREE.WebGLRenderTarget(width, height, { ...plain, depthBuffer: true }),
      sum: new THREE.WebGLRenderTarget(width, height, plain),
      last: new THREE.WebGLRenderTarget(width, height, plain),
    }
  }
  type Buffers = ReturnType<typeof buffers>
  const free = (set: Buffers) => Object.values(set).forEach((target) => target.dispose())
  let screen = buffers(4, 4, 4)

  const flat = new THREE.Camera()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
  const bare = { vertexShader, depthTest: false, depthWrite: false, toneMapped: false }
  const add = new THREE.ShaderMaterial({ ...bare, transparent: true, uniforms: { map: { value: null }, share: { value: 1 } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D map; uniform float share; void main(){ gl_FragColor=vec4(min(texture2D(map,vUv).rgb,vec3(12.)),share); }' })
  const mixer = { live: { value: null as THREE.Texture | null }, sum: { value: null as THREE.Texture | null }, last: { value: null as THREE.Texture | null }, settled: { value: 0 }, fade: { value: 0 } }
  const MIX = 'varying vec2 vUv; uniform sampler2D live,sum,last; uniform float settled,fade; vec3 blended(){ return mix(mix(texture2D(live,vUv).rgb,texture2D(sum,vUv).rgb,settled),texture2D(last,vUv).rgb,fade); }'
  // Writes into `last`, so it must not read from it.
  const keep = new THREE.ShaderMaterial({ ...bare, blending: THREE.NoBlending, uniforms: { live: mixer.live, sum: mixer.sum, settled: mixer.settled }, fragmentShader: 'varying vec2 vUv; uniform sampler2D live,sum; uniform float settled; void main(){ gl_FragColor=vec4(mix(texture2D(live,vUv).rgb,texture2D(sum,vUv).rgb,settled),1.); }' })
  const finish = new THREE.ShaderMaterial({
    ...bare,
    blending: THREE.NoBlending,
    uniforms: mixer,
    fragmentShader: /* glsl */ `
      ${MIX}
      // Keeps hues true in full sun and rolls off the brightest parts.
      vec3 tone(vec3 c){
        float x=min(c.r,min(c.g,c.b)); float offset=x<.08?x-6.25*x*x:.04; c-=offset;
        float peak=max(c.r,max(c.g,c.b)); const float start=.70; if(peak<start) return c;
        float d=1.-start; float to=1.-d*d/(peak+d-start); c*=to/peak;
        float g=1.-1./(.15*(peak-to)+1.); return mix(c,vec3(to),g);
      }
      void main(){
        vec3 c=tone(blended()*.90);
        c=mix(c,c*c*(3.-2.*c),.22);
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.16;
        c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
        gl_FragColor=vec4(c,1.);
      }`,
  })

  function draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(quad, flat)
  }

  // ---- Camera ----
  function frameFor(aspect: number, fov = options.fov(aspect)) {
    camera.aspect = aspect
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  function look(at: THREE.Vector3, target: THREE.Vector3) {
    camera.position.copy(at)
    if (options.farSky) sky.position.copy(at)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }

  // ---- Drawing ----
  function lightAt(light: THREE.DirectionalLight, direction: THREE.Vector3) {
    light.position.copy(direction).multiplyScalar(options.shadow.away).add(light.target.position)
  }
  function plainLight() {
    lightAt(sun, SUN)
    lightAt(dome, new THREE.Vector3(0, 1, 0))
    dome.intensity = 0
    sun.shadow.radius = 1.6
    scene.environmentIntensity = dim(1, 0.26)
  }
  function drawLive(set: Buffers) {
    plainLight()
    camera.clearViewOffset()
    renderer.shadowMap.needsUpdate = true
    renderer.setRenderTarget(set.live)
    renderer.render(scene, camera)
  }
  const direction = new THREE.Vector3()
  const across = new THREE.Vector3().crossVectors(SUN, new THREE.Vector3(0, 1, 0)).normalize()
  const upward = new THREE.Vector3().crossVectors(across, SUN).normalize()
  /** One more look at the same view, with the sun, the sky and the pixel grid moved a little. */
  function drawPass(set: Buffers, index: number) {
    const a = (0.5 + index * 0.7548776662) % 1
    const b = (0.5 + index * 0.569840291) % 1
    const c = (0.5 + index * 0.6180339887) % 1
    const spread = Math.sqrt(c) * 0.007
    direction.copy(SUN).addScaledVector(across, Math.cos(a * 6.2832) * spread).addScaledVector(upward, Math.sin(a * 6.2832) * spread).normalize()
    lightAt(sun, direction)
    sun.shadow.radius = 1
    // Even spread over the half of the sky above us.
    const y = 0.03 + 0.97 * b
    const flatPart = Math.sqrt(1 - y * y)
    direction.set(Math.cos(a * 6.2832) * flatPart, y, Math.sin(a * 6.2832) * flatPart)
    lightAt(dome, direction)
    const high = Math.pow(y, 0.55)
    dome.color.setRGB(0.8 - 0.36 * high, 0.86 - 0.28 * high, 0.92 - 0.12 * high)
    const glow = Math.pow(Math.max(direction.dot(SUN), 0), 6)
    dome.color.r += 0.34 * glow
    dome.color.g += 0.25 * glow
    dome.color.b += 0.13 * glow
    if (dusk) dome.color.lerp(new THREE.Color(0.34, 0.45, 0.8), 0.7 * dusk)
    dome.intensity = Math.PI * 2 * SKY_SHARE * dim(1, 0.23)
    scene.environmentIntensity = (1 - SKY_SHARE * 0.86) * dim(1, 0.26)
    const { width, height } = set.pass
    camera.setViewOffset(width, height, a - 0.5, c - 0.5, width, height)
    renderer.shadowMap.needsUpdate = true
    renderer.setRenderTarget(set.pass)
    renderer.render(scene, camera)
    camera.clearViewOffset()
    add.uniforms.map.value = set.pass.texture
    add.uniforms.share.value = 1 / (index + 1)
    renderer.autoClear = false
    draw(add, set.sum)
    renderer.autoClear = true
  }
  function showBuffers(set: Buffers) {
    mixer.live.value = set.live.texture
    mixer.sum.value = set.sum.texture
    mixer.last.value = set.last.texture
  }
  function present() {
    showBuffers(screen)
    draw(finish, null)
  }

  // ---- Movement ----
  let frame = 0
  let running = false
  let ready = false
  let gone = false
  let dirty = true
  let done = 0
  let stillSince = 0
  let fadeFrom = -1
  let travel: { from: Pose; to: Pose; fromAt: THREE.Vector3; toAt: THREE.Vector3; over: boolean; curve: THREE.CatmullRomCurve3 | null; start: number; time: number } | null = null
  const speed = { around: 0, above: 0 }
  let ratio = 1
  let slow = 0
  let lastFrame = 0
  // How many looks to average. Halved on devices that need long for each.
  let goal = passes
  let settleStart = 0
  // The browser reports lost graphics a moment late, and drawing in between throws.
  const context = renderer.getContext()
  const dead = () => gone || context.isContextLost()

  function wake() {
    if (!running || gone || frame) return
    frame = requestAnimationFrame(tick)
  }
  function change() {
    dirty = true
    wake()
  }
  /** Holds the current picture for a moment, so the next one can fade in over it. */
  function hold() {
    if (!ready || dead()) return
    showBuffers(screen)
    draw(keep, screen.last)
    fadeFrom = performance.now()
    mixer.fade.value = 1
  }

  function step(now: number) {
    let moving = world.animate(now)
    if (travel) {
      const t = Math.min(1, (now - travel.start) / travel.time)
      const e = ease(t)
      const { from, to } = travel
      if (travel.curve) {
        // On foot: look where you are going, and only turn to the new view at the end.
        const ahead = travel.curve.getPointAt(Math.min(1, e + 0.16))
        const glance = from.target.clone().lerp(ahead, Math.min(1, e * 4))
        look(travel.curve.getPointAt(e), glance.lerp(to.target, Math.max(0, (e - 0.62) / 0.38)))
        if (t >= 1) world.pose = clonePose(to)
      } else if (travel.over) {
        // Up and around over the fence, not through it.
        const arc = Math.sin(Math.PI * e)
        const at = travel.fromAt.clone().lerp(travel.toAt, e).add(new THREE.Vector3(arc * 2.6, arc * 2.1, 0))
        look(at, from.target.clone().lerp(to.target, e))
        if (t >= 1) world.pose = clonePose(to)
      } else {
        world.pose = {
          target: from.target.clone().lerp(to.target, e),
          around: from.around + (to.around - from.around) * e,
          above: from.above + (to.above - from.above) * e,
          distance: from.distance + (to.distance - from.distance) * e,
        }
        look(position(world.pose), world.pose.target)
      }
      if (t >= 1) travel = null
      moving = true
    } else if (fixed) {
      look(fixed.eye, fixed.target)
    } else {
      if (!pointers.size && (Math.abs(speed.around) > 0.01 || Math.abs(speed.above) > 0.01)) {
        orbit(speed.around, speed.above)
        speed.around *= 0.9
        speed.above *= 0.86
        moving = true
      }
      look(position(world.pose), world.pose.target)
    }
    return moving
  }

  function tick(now: number) {
    frame = 0
    if (dead() || !running) return
    const moving = step(now)
    if (moving || dirty) {
      drawLive(screen)
      dirty = false
      done = 0
      stillSince = now
      mixer.settled.value = 0
      // Fewer pixels when a phone can't keep up while turning.
      if (moving && lastFrame && now - lastFrame < 200) {
        slow = now - lastFrame > 30 ? slow + 1 : Math.max(0, slow - 1)
        if (slow > 14 && ratio > 0.85) {
          slow = 0
          ratio *= 0.8
          resize(true)
          drawLive(screen)
        }
      }
      lastFrame = moving ? now : 0
      fade(now)
      present()
      world.onFrame?.()
      wake()
      return
    }
    const fading = fade(now)
    const settle = floats && done < goal && now - stillSince > 90 && !pointers.size
    if (settle) {
      if (done === 0) settleStart = now
      if (done === 8 && now - settleStart > 8 * 40) goal = 16
      drawPass(screen, done)
      done++
      const t = Math.max(0, (done - 6) / (goal * 0.7 - 6))
      mixer.settled.value = Math.min(1, t * t * (3 - 2 * Math.min(1, t)))
      if (done === goal) mixer.settled.value = 1
    }
    if (settle || fading) present()
    if (fading || (floats && done < goal && !pointers.size)) wake()
  }
  function fade(now: number) {
    if (fadeFrom < 0) return false
    const t = (now - fadeFrom) / 260
    mixer.fade.value = t >= 1 ? 0 : 1 - t * t * (3 - 2 * t)
    if (t >= 1) fadeFrom = -1
    return true
  }

  // ---- Looking around ----
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch = 0
  let panning = false
  let tap: { x: number; y: number } | null = null
  /** Slides the target over the ground, so what is under the finger stays under it. */
  function slide(dx: number, dy: number) {
    if (!options.pan) return
    const reach = (2 * world.pose.distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(1, canvas.clientHeight)
    const a = THREE.MathUtils.degToRad(world.pose.around)
    const deep = (dy * reach) / Math.max(0.35, Math.sin(THREE.MathUtils.degToRad(world.pose.above)))
    world.pose.target.x -= Math.cos(a) * dx * reach + Math.sin(a) * deep
    world.pose.target.z += Math.sin(a) * dx * reach - Math.cos(a) * deep
    options.pan(world.pose.target)
  }
  function orbit(around: number, above: number) {
    world.pose.around = clamp(world.pose.around + around, world.limits.around)
    world.pose.above = clamp(world.pose.above + above, world.limits.above)
  }
  function moveCloser(factor: number) {
    world.pose.distance = clamp(world.pose.distance * factor, world.limits.distance)
    change()
  }
  function down(event: PointerEvent) {
    if (fixed || (event.pointerType === 'mouse' && event.button !== 0 && !(options.pan && event.button === 2))) return
    if (travel) return
    canvas.setPointerCapture(event.pointerId)
    tap = pointers.size || event.button ? null : { x: event.clientX, y: event.clientY }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    pinch = 0
    panning = event.button === 2 || event.shiftKey
    speed.around = speed.above = 0
  }
  function move(event: PointerEvent) {
    const last = pointers.get(event.pointerId)
    if (!last) return
    if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 7) tap = null
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y]
    last.x = event.clientX
    last.y = event.clientY
    if (pointers.size === 1 && options.pan && panning) slide(dx, dy)
    else if (pointers.size === 1) {
      speed.around = (-dx * 90) / Math.max(320, canvas.clientWidth)
      speed.above = (dy * 50) / Math.max(320, canvas.clientHeight)
      orbit(speed.around, speed.above)
    } else {
      const [a, b] = Array.from(pointers.values())
      const gap = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch) world.pose.distance = clamp((world.pose.distance * pinch) / gap, world.limits.distance)
      pinch = gap
      slide(dx / 2, dy / 2)
    }
    options.onMove?.()
    change()
  }
  function up(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return
    pinch = 0
    if (tap && event.type === 'pointerup') {
      const box = canvas.getBoundingClientRect()
      options.onTap?.(event.clientX - box.left, event.clientY - box.top)
    }
    tap = null
    if (reduced || pointers.size) speed.around = speed.above = 0
    wake()
  }
  function wheel(event: WheelEvent) {
    // A page zoom gesture stays a page zoom gesture.
    if (options.page || event.ctrlKey || fixed || travel) return
    event.preventDefault()
    options.onMove?.()
    moveCloser(Math.exp(clamp(event.deltaY, [-120, 120]) * 0.0011))
  }
  function key(event: KeyboardEvent) {
    if (fixed || travel) return
    const turns: Record<string, [number, number]> = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }
    if (turns[event.key]) orbit(...turns[event.key])
    else if (event.key === '+' || event.key === '=') moveCloser(0.88)
    else if (event.key === '-') moveCloser(1.13)
    else return
    event.preventDefault()
    options.onMove?.()
    change()
  }

  function resize(force = false) {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight || dead()) return
    const limit = small ? 1_150_000 : 2_600_000
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(limit / (clientWidth * clientHeight))) * ratio
    const [width, height] = [Math.max(2, Math.round(clientWidth * dpr)), Math.max(2, Math.round(clientHeight * dpr))]
    if (!force && canvas.width === width && canvas.height === height) return
    renderer.setSize(width, height, false)
    free(screen)
    screen = buffers(width, height, 4)
    mixer.fade.value = 0
    fadeFrom = -1
    frameFor(clientWidth / clientHeight)
    if (ready) {
      // Resizing clears the canvas, so draw before the browser shows it.
      if (!travel) step(performance.now())
      drawLive(screen)
      mixer.settled.value = 0
      present()
      world.onFrame?.()
      done = 0
      stillSince = performance.now()
      wake()
    }
  }

  /** `over` goes around over the fence. `via` walks past these spots instead. */
  function goTo(to: Pose, over: boolean, time: number, via?: THREE.Vector3[]) {
    speed.around = speed.above = 0
    if (reduced || !ready) {
      hold()
      world.pose = clonePose(to)
      travel = null
    } else travel = { from: clonePose(world.pose), to: clonePose(to), fromAt: camera.position.clone(), toAt: position(to), over, curve: via ? new THREE.CatmullRomCurve3([camera.position.clone(), ...via, position(to)], false, 'centripetal') : null, start: performance.now(), time }
    change()
  }

  const watcher = new ResizeObserver(() => resize())
  let onScreen = true
  const visibility = () => {
    running = ready && onScreen && !document.hidden
    if (running) change()
    else if (frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  const seen = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    visibility()
  })
  document.addEventListener('visibilitychange', visibility)
  const lost = (event: Event) => {
    event.preventDefault()
    gone = true
    options.onLost?.()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('keydown', key)

  const menu = (event: Event) => event.preventDefault()
  if (options.pan) canvas.addEventListener('contextmenu', menu)

  let compiled: Promise<unknown> = Promise.resolve()

  return {
    small,
    reduced,
    scene,
    camera,
    canvas,
    materials,
    shapes,
    sky,
    dead,
    hold,
    change,
    goTo,
    position,
    look,
    frameFor,
    get pose() { return world.pose },
    set pose(next: Pose) { world.pose = next },
    set limits(next: Limits) { world.limits = next },
    /** Where the camera is heading, or null when it isn't. */
    get heading() { return travel && travel.to },
    stop() { travel = null },
    get dusk() { return dusk > 0 },
    set dusk(on: boolean) {
      dusk = on ? 1 : 0
      sun.intensity = dim(SUN_POWER, 0.5)
      sun.color.copy(SUN_COLOR).lerp(new THREE.Color(0.55, 0.66, 1), dusk)
      sky.material.uniforms.dusk.value = dusk
      materials.night(on)
    },
    /** Points the shadows at another part of the scene. */
    aim(x: number, z: number) {
      for (const light of [sun, dome]) {
        light.target.position.set(x, options.shadow.center[1], z)
        light.target.updateMatrixWorld()
      }
    },
    zoom(direction: 1 | -1) {
      if (gone || fixed || travel) return
      const to = clonePose(world.pose)
      to.distance = clamp(world.pose.distance * (direction > 0 ? 0.78 : 1.28), world.limits.distance)
      goTo(to, false, 320)
    },
    /** Holds the camera at one spot until it is set back to null. */
    set fixed(next: { eye: THREE.Vector3; target: THREE.Vector3 } | null) { fixed = next },
    /** Everything is in the scene: get the graphics card ready and draw. */
    start(next: World) {
      world = next
      resize(true)
      plainLight()
      step(performance.now())
      renderer.setRenderTarget(screen.live)
      compiled = renderer.compileAsync(scene, camera).catch(() => undefined)
      renderer.setRenderTarget(null)
      watcher.observe(canvas)
      seen.observe(canvas)
      compiled.then(() => {
        if (dead()) return
        ready = true
        step(performance.now())
        drawLive(screen)
        present()
        world.onFrame?.()
        dirty = false
        stillSince = performance.now()
        visibility()
        options.onReady?.()
      })
    },
    picture({ width, height, passes: count = small ? 14 : 28, arrange, restore }: Shot) {
      const set = buffers(width, height, floats ? 0 : 4)
      const kept = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), settled: mixer.settled.value, fade: mixer.fade.value }
      const out = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false })
      try {
        arrange()
        if (floats) for (let i = 0; i < count; i++) drawPass(set, i)
        else drawLive(set)
        showBuffers(set)
        mixer.settled.value = floats ? 1 : 0
        mixer.fade.value = 0
        draw(finish, out)
        const pixels = new Uint8Array(width * height * 4)
        renderer.readRenderTargetPixels(out, 0, 0, width, height, pixels)
        const result = document.createElement('canvas')
        result.width = width
        result.height = height
        const flatCanvas = result.getContext('2d')!
        const image = flatCanvas.createImageData(width, height)
        for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4)
        flatCanvas.putImageData(image, 0, 0)
        return result
      } finally {
        restore()
        if (canvas.clientWidth && canvas.clientHeight) frameFor(canvas.clientWidth / canvas.clientHeight)
        camera.position.copy(kept.position)
        camera.quaternion.copy(kept.quaternion)
        camera.updateMatrixWorld()
        mixer.settled.value = kept.settled
        mixer.fade.value = kept.fade
        plainLight()
        free(set)
        out.dispose()
        renderer.setRenderTarget(null)
      }
    },
    dispose() {
      gone = true
      if (frame) cancelAnimationFrame(frame)
      watcher.disconnect()
      seen.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', key)
      canvas.removeEventListener('contextmenu', menu)
      // The renderer keeps checking its programs until they are compiled, so they have to outlive that.
      compiled.then(() => {
        world.dispose()
        shapes.dispose()
        materials.dispose()
        environment.dispose()
        free(screen)
        for (const mesh of [sky, lightSky]) {
          mesh.geometry.dispose()
          mesh.material.dispose()
        }
        for (const material of [add, keep, finish]) material.dispose()
        quad.geometry.dispose()
        sun.dispose()
        dome.dispose()
        renderer.dispose()
        renderer.forceContextLoss()
      })
    },
  }
}
