import * as THREE from 'three'
import type { FinishId, HardwareId, StyleId } from '@/lib/fence/catalog'
import { STYLES } from '@/lib/fence/catalog'

/**
 * Every surface is drawn on the graphics card when the stage starts, so there is nothing to download
 * and nothing with someone else's rights on it.
 */

const NOISE = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uA; uniform vec3 uB; uniform float uSeed;
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)+uSeed*.013); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float noise(vec2 p, vec2 per){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=hash(mod(i,per)), b=hash(mod(i+vec2(1,0),per)), c=hash(mod(i+vec2(0,1),per)), d=hash(mod(i+vec2(1,1),per));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float fbm(vec2 p, vec2 per){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p,per); p*=2.; per*=2.; a*=.5; } return s; }
`

/** Planks on the sheet and how long each one is, in meters. A board shows one of them, from a random start, in one of four mirrored ways. */
const PLANKS = 18
const PLANK_LONG = 4.8

/**
 * Each row is a cut through its own invented log: how far off the center the saw went decides between straight grain and
 * arches, and only about every third plank has a knot.
 */
const PLANK = /* glsl */ `
  float row=floor(vUv.y*${PLANKS}.), v=fract(vUv.y*${PLANKS}.);
  float x=vUv.x*${PLANK_LONG}, y=(v-.5)*.14;
  float r1=hash(vec2(row,3.)), r2=hash(vec2(row,7.)), r3=hash(vec2(row,11.)), r4=hash(vec2(row,17.)), r5=hash(vec2(row,23.));
  vec2 per=vec2(1024.);
  float bend=(fbm(vec2(vUv.x*8.,row*5.+v*.8),vec2(8.,1024.))-.5)*.05;
  float taper=.034*sin(6.2831*(vUv.x+r3))+.012*sin(6.2831*(vUv.x*3.+r4));
  float center=(r1-.5)*mix(.05,.3,step(.55,r5));
  vec2 k=vec2((x-${PLANK_LONG}*r2)*mix(.4,.75,r4), y-(r4-.5)*.075);
  float knot=r3>.66 ? exp(-dot(k,k)*mix(5000.,15000.,r5)) : 0.;
  float d=sqrt(pow(y-center+bend*.5,2.)+pow(.012+.04*r2+taper+bend*.35,2.))+knot*.024;
  float ring=fract(d*(95.+110.*r1)+fbm(vec2(vUv.x*16.,v*3.+row*9.),vec2(16.,1024.))*.55);
  float late=smoothstep(.35,.92,ring)*(1.-smoothstep(.93,1.,ring))*mix(.55,1.1,r5);
  float fiber=noise(vec2(vUv.x*96.,vUv.y*3300.),vec2(96.,3300.));
  float fiber2=noise(vec2(vUv.x*320.,vUv.y*5600.),vec2(320.,5600.));
  float pore=smoothstep(.8,1.,noise(vec2(vUv.x*440.,vUv.y*4200.+7.),vec2(440.,4200.)));
  float wash=fbm(vec2(vUv.x*6.,vUv.y*54.),vec2(6.,54.));
  float sap=smoothstep(.72,1.,r2)*smoothstep(.1,.9,v+bend*3.);
`

/** Pressed boards: the same faint pattern of long strokes everywhere, no knots and no rings. */
const PRESSED = /* glsl */ `
  float row=floor(vUv.y*${PLANKS}.), v=fract(vUv.y*${PLANKS}.);
  float r1=hash(vec2(row,3.));
  float wave=(fbm(vec2(vUv.x*12.,row*7.+v*2.),vec2(12.,1024.))-.5)*.5;
  float stroke=noise(vec2(vUv.x*42.,(vUv.y*${PLANKS}.+wave)*46.),vec2(42.,4096.));
  float fine=noise(vec2(vUv.x*150.,(vUv.y*${PLANKS}.+wave*.6)*120.),vec2(150.,8192.));
  float wash=fbm(vec2(vUv.x*7.,vUv.y*40.),vec2(7.,40.));
`

const SHADERS = {
  wood: PLANK + /* glsl */ `
    vec3 c=mix(uA,uB,late*.4+fiber*.22+wash*.36-.1);
    c=mix(c,uA*vec3(1.22,1.24,1.2),sap*.45);
    c*=.9+.2*fiber2-.2*pore;
    c=mix(c,uB*.5,clamp(knot*1.15,0.,.66));
    gl_FragColor=vec4(c,1.);`,
  woodDetail: PLANK + /* glsl */ `
    float h=.6-late*.26-fiber*.24-pore*.3+fiber2*.1-knot*.12;
    gl_FragColor=vec4(h,.62+.2*fiber-.14*late,0.,1.);`,
  pressed: PRESSED + /* glsl */ `
    vec3 c=mix(uA,uB,clamp(stroke*.5+fine*.22+wash*.5-.2,0.,1.));
    gl_FragColor=vec4(c,1.);`,
  pressedDetail: PRESSED + /* glsl */ `
    gl_FragColor=vec4(.5+stroke*.34-fine*.2,.7+.2*stroke,0.,1.);`,
  // Height in red, roughness in green.
  smooth: /* glsl */ `
    float h=fbm(vUv*24.,vec2(24.)); float streak=noise(vec2(vUv.x*90.,vUv.y*4.),vec2(90.,4.));
    gl_FragColor=vec4(h*.6+streak*.4,.84+.3*h,0.,1.);`,
  powder: /* glsl */ `
    float h=fbm(vUv*150.,vec2(150.)); gl_FragColor=vec4(h,.8+.35*h,0.,1.);`,
  // Zinc: flat crystals that each catch the light a little differently.
  zinc: /* glsl */ `
    vec2 p=vUv*26.; vec2 i=floor(p), f=fract(p); float best=9., id=0.;
    for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 o=vec2(float(a),float(b)); vec2 cell=mod(i+o,26.); vec2 q=o+vec2(hash(cell),hash(cell+7.))-f; float m=dot(q,q); if(m<best){ best=m; id=hash(cell+3.); } }
    gl_FragColor=vec4(.5+.2*fbm(vUv*40.,vec2(40.)),.55+.6*id,0.,1.);`,
  // Woven wire: height in red, how much wire there is in alpha. Smaller copies average out, so far away it becomes a veil.
  weave: /* glsl */ `
    vec2 p=vUv; float u=p.x+p.y, w=p.x-p.y;
    float a=abs(fract(u)-.5), b=abs(fract(w)-.5);
    const float r=.052;
    float bend=.012*sin(6.2831*p.y*2.);
    a=abs(fract(u+bend)-.5); b=abs(fract(w-bend)-.5);
    float wa=1.-smoothstep(r*.82,r,a), wb=1.-smoothstep(r*.82,r,b);
    float ha=sqrt(max(0.,1.-pow(a/r,2.))), hb=sqrt(max(0.,1.-pow(b/r,2.)));
    float over=step(.5,fract(floor(u)*.5+floor(w)*.5));
    float h=max(wa*ha*(over>.5?1.:.72),wb*hb*(over>.5?.72:1.));
    gl_FragColor=vec4(h,.6,0.,max(wa,wb));`,
  stucco: /* glsl */ `
    float a=fbm(vUv*70.,vec2(70.)), b=noise(vUv*260.,vec2(260.)), t=smoothstep(.36,.66,a);
    gl_FragColor=vec4(t*.5+b*.5,.95,0.,1.);`,
  stuccoColor: /* glsl */ `
    float a=fbm(vUv*3.,vec2(3.)), b=fbm(vUv*40.,vec2(40.));
    gl_FragColor=vec4(uA*(.92+.1*a+.06*b),1.);`,
  lawn: /* glsl */ `
    float big=fbm(vUv*3.,vec2(3.)), mid=fbm(vUv*14.,vec2(14.));
    float s1=noise(vUv*vec2(420.,260.),vec2(420.,260.)), s2=noise(vUv*vec2(230.,460.)+3.,vec2(230.,460.));
    float blade=smoothstep(.2,.8,s1*.5+s2*.5);
    vec3 c=mix(uA,uB,clamp(blade*.9+mid*.5-.2,0.,1.))*(.86+.3*big);
    c=mix(c,vec3(.17,.17,.045),smoothstep(.55,.8,big)*.2);
    gl_FragColor=vec4(c,1.);`,
  concrete: /* glsl */ `
    float a=fbm(vUv*5.,vec2(5.)), b=noise(vUv*190.,vec2(190.)), p=smoothstep(.83,.95,noise(vUv*90.,vec2(90.)));
    gl_FragColor=vec4(uA*(.86+.2*a+.12*b-.22*p),1.);`,
  // Architectural shingles, three rows of tabs with their own shade and a shadow under each row.
  shingle: /* glsl */ `
    float rows=8.; float r=floor(vUv.y*rows), fy=fract(vUv.y*rows);
    float shift=hash(vec2(r,5.)); float n=11.;
    float q=vUv.x*n+shift*3.; float tab=floor(q), fx=fract(q);
    float split=.3+.4*hash(vec2(mod(tab,n),r+9.));
    float id=hash(vec2(mod(tab,n)+step(split,fx)*20.,r));
    float grain=noise(vUv*vec2(420.,320.),vec2(420.,320.));
    float raised=step(.5,hash(vec2(mod(tab,n)+step(split,fx)*20.,r+31.)));
    float edge=smoothstep(.0,.05,fy)*(1.-.35*smoothstep(.9,1.,fy));
    float side=smoothstep(0.,.02,min(fx,abs(fx-split)));
    vec3 c=mix(uA,uB,id*.8+.2*fbm(vUv*3.,vec2(3.)))*(.78+.44*grain);
    c*=mix(.5,1.,edge)*mix(.78,1.,side)*mix(.9,1.05,raised);
    gl_FragColor=vec4(c,1.);`,
  mulch: /* glsl */ `
    float a=noise(vUv*vec2(60.,34.),vec2(60.,34.)), b=noise(vUv*vec2(30.,70.)+5.,vec2(30.,70.)), c1=fbm(vUv*8.,vec2(8.));
    float chip=max(a,b);
    gl_FragColor=vec4(mix(uA,uB,smoothstep(.35,.95,chip))*(.7+.6*c1),1.);`,
  // Far trees: a hazy silhouette with its own light and shade.
  treeline: /* glsl */ `
    vec2 per=vec2(40.,1024.);
    float bumps=noise(vec2(vUv.x*46.,4.),vec2(46.,1024.)); float top=.3+.26*noise(vec2(vUv.x*14.,1.),vec2(14.,1024.))+.16*sqrt(bumps)+.035*noise(vec2(vUv.x*300.,9.),vec2(300.,1024.));
    float edge=smoothstep(top+.012,top-.03,vUv.y);
    float lump=fbm(vec2(vUv.x*80.,vUv.y*7.),vec2(80.,1024.)), fine=noise(vec2(vUv.x*620.,vUv.y*48.),vec2(620.,1024.));
    vec3 c=mix(uA,uB,clamp(lump*1.1+fine*.35-.35+.3*(vUv.y/top),0.,1.));
    c=mix(c,vec3(.56,.66,.66),.3);
    gl_FragColor=vec4(c,edge);`,
} as const

type Bake = keyof typeof SHADERS

export type Surface = THREE.MeshStandardMaterial

/** The strip of the plank sheet a board shows, worked out like in the shader below. For viewers that don't run it. */
export function plankUv([x, y, z]: readonly [number, number, number], u: number, v: number): [number, number] {
  const fract = (value: number) => value - Math.floor(value)
  const plank = fract(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453)
  const over = Math.min(1, Math.max(0, v))
  return [(fract(plank * 57.31) >= 0.5 ? -u : u) / PLANK_LONG + fract(plank * 91.7), (Math.floor(plank * PLANKS) + 0.05 + 0.9 * (fract(plank * 131.7) >= 0.5 ? 1 - over : over)) / PLANKS]
}

// Linear-light colors. White stays well under 1 so it keeps its shape in full sun.
const rgb = (r: number, g: number, b: number) => new THREE.Color(r, g, b)
const WOOD: Partial<Record<FinishId, [THREE.Color, THREE.Color]>> = {
  cedar: [rgb(0.54, 0.318, 0.168), rgb(0.265, 0.115, 0.048)],
  honey: [rgb(0.62, 0.315, 0.092), rgb(0.33, 0.128, 0.026)],
  walnut: [rgb(0.2, 0.11, 0.063), rgb(0.07, 0.033, 0.018)],
}
const PRESSED_COLORS: Partial<Record<FinishId, [THREE.Color, THREE.Color]>> = {
  teak: [rgb(0.33, 0.165, 0.078), rgb(0.165, 0.074, 0.034)],
  driftwood: [rgb(0.335, 0.29, 0.236), rgb(0.185, 0.156, 0.126)],
  charcoal: [rgb(0.076, 0.079, 0.082), rgb(0.032, 0.034, 0.036)],
}
const VINYL: Partial<Record<FinishId, THREE.Color>> = { white: rgb(0.77, 0.775, 0.755), sand: rgb(0.55, 0.445, 0.305), gray: rgb(0.29, 0.305, 0.31) }
const METAL: Partial<Record<FinishId, THREE.Color>> = { black: rgb(0.017, 0.018, 0.019), bronze: rgb(0.078, 0.047, 0.028), white: rgb(0.7, 0.71, 0.7) }

export function createMaterials(renderer: THREE.WebGLRenderer, small: boolean) {
  const targets: THREE.WebGLRenderTarget[] = []
  const surfaces = new Map<string, THREE.Material>()
  const anisotropy = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy())
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const flat = new THREE.Camera()

  function bake(name: Bake, width: number, height: number, options: { color?: boolean; /** Doesn't repeat upwards. */ once?: boolean; a?: THREE.Color; b?: THREE.Color; seed?: number } = {}) {
    const target = new THREE.WebGLRenderTarget(width, height, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: options.once ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping,
      anisotropy,
      colorSpace: options.color ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      depthBuffer: false,
    })
    const material = new THREE.ShaderMaterial({
      uniforms: { uA: { value: options.a ?? new THREE.Color(1, 1, 1) }, uB: { value: options.b ?? new THREE.Color(0, 0, 0) }, uSeed: { value: options.seed ?? 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `${NOISE}void main(){${SHADERS[name]}}`,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    })
    quad.material = material
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(quad, flat)
    renderer.setRenderTarget(before)
    material.dispose()
    targets.push(target)
    return target.texture
  }

  function once<T extends THREE.Material>(key: string, make: () => T): T {
    const found = surfaces.get(key)
    if (found) return found as T
    const made = make()
    surfaces.set(key, made)
    return made
  }

  const shared = new Map<string, THREE.Texture>()
  function texture(key: string, make: () => THREE.Texture) {
    let found = shared.get(key)
    if (!found) shared.set(key, (found = make()))
    return found
  }
  const sheet: [number, number] = small ? [2048, 1024] : [4096, 2048]

  /** Boards read their own strip of the plank sheet, along the grain. */
  function boards(key: string, map: () => THREE.Texture, detail: THREE.Texture, look: { bump: number; roughness: number }) {
    return once(key, () => {
      const material = new THREE.MeshStandardMaterial({ map: map(), bumpMap: detail, bumpScale: look.bump, roughnessMap: detail, roughness: look.roughness })
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', /* glsl */ `
          #include <uv_vertex>
          #ifdef USE_INSTANCING
            float plank=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453);
            float turned=step(.5,fract(plank*57.31)), upside=step(.5,fract(plank*131.7));
            float along=mix(uv.x,-uv.x,turned)/${PLANK_LONG}+fract(plank*91.7);
            float over=clamp(uv.y,0.,1.); over=mix(over,1.-over,upside);
            vec2 plankUv=vec2(along,(floor(plank*${PLANKS}.)+.05+.9*over)/${PLANKS}.);
            vMapUv=plankUv; vBumpMapUv=plankUv; vRoughnessMapUv=plankUv;
          #endif
          vCut=1.-abs(normal.z);`).replace('#include <common>', '#include <common>\nvarying float vCut;')
        // Sawn edges don't shine. With a highlight they look like daylight between the boards.
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=1.-smoothstep(.05,.4,vCut); material.specularF90*=1.-smoothstep(.05,.4,vCut);')
      }
      material.customProgramCacheKey = () => 'plank'
      return material
    })
  }

  function wood(finish: FinishId) {
    const [a, b] = WOOD[finish]!
    return boards(`wood-${finish}`, () => bake('wood', ...sheet, { color: true, a, b, seed: 4 }), texture('wood', () => bake('woodDetail', ...sheet, { seed: 4 })), { bump: 1.1, roughness: finish === 'cedar' ? 1 : 0.84 })
  }
  function pressed(finish: FinishId) {
    const [a, b] = PRESSED_COLORS[finish]!
    return boards(`pressed-${finish}`, () => bake('pressed', 2048, 1024, { color: true, a, b, seed: 9 }), texture('pressed', () => bake('pressedDetail', 2048, 1024, { seed: 9 })), { bump: 0.9, roughness: 0.78 })
  }

  function vinyl(finish: FinishId) {
    return once(`vinyl-${finish}`, () => {
      const smooth = texture('smooth', () => bake('smooth', 512, 512, { seed: 2 }))
      return new THREE.MeshStandardMaterial({ color: VINYL[finish] ?? VINYL.white, roughness: 0.4, roughnessMap: smooth, bumpMap: smooth, bumpScale: 0.25 })
    })
  }

  function metal(finish: FinishId | 'hardware') {
    return once(`metal-${finish}`, () => {
      const powder = texture('powder', () => bake('powder', 512, 512, { seed: 3 }))
      return new THREE.MeshStandardMaterial({
        color: finish === 'hardware' ? METAL.black : METAL[finish],
        metalness: finish === 'white' ? 0 : 0.25,
        roughness: finish === 'hardware' ? 0.42 : 0.46,
        roughnessMap: powder,
        bumpMap: powder,
        bumpScale: 0.2,
      })
    })
  }

  function galvanized() {
    return once('galvanized', () => {
      const zinc = texture('zinc', () => bake('zinc', 1024, 1024, { seed: 12 }))
      return new THREE.MeshStandardMaterial({ color: rgb(0.5, 0.52, 0.535), metalness: 0.72, roughness: 0.62, roughnessMap: zinc, bumpMap: zinc, bumpScale: 0.12 })
    })
  }
  const tube = (finish: FinishId) => (finish === 'galvanized' ? galvanized() : metal(finish))

  /** The mesh is a flat sheet. Its picture fades to an even veil with distance instead of flickering. */
  function weave(finish: FinishId) {
    return once(`weave-${finish}`, () => {
      const map = texture('weave', () => bake('weave', 512, 512))
      const coated = finish !== 'galvanized'
      const material = new THREE.MeshStandardMaterial({
        color: coated ? rgb(0.02, 0.021, 0.022) : rgb(0.46, 0.475, 0.485),
        metalness: coated ? 0.1 : 0.6,
        roughness: coated ? 0.5 : 0.5,
        bumpMap: map,
        bumpScale: 1.6,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      material.onBeforeCompile = (shader) => {
        shader.uniforms.weave = { value: map }
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D weave;')
          .replace('#include <map_fragment>', 'diffuseColor.a*=texture2D(weave,vBumpMapUv).a; if(diffuseColor.a<.01) discard;')
      }
      material.customProgramCacheKey = () => 'weave'
      return material
    })
  }

  function repeated(source: THREE.Texture, x: number, y: number) {
    source.repeat.set(x, y)
    return source
  }

  const setting = {
    lawn: () => once('lawn', () => new THREE.MeshStandardMaterial({ map: repeated(bake('lawn', 1024, 1024, { color: true, a: rgb(0.075, 0.125, 0.026), b: rgb(0.17, 0.255, 0.058), seed: 5 }), 24, 24), roughness: 1 })),
    stucco: () => once('stucco', () => new THREE.MeshStandardMaterial({
      map: repeated(bake('stuccoColor', 512, 512, { color: true, a: rgb(0.76, 0.665, 0.53), seed: 6 }), 0.5, 0.5),
      bumpMap: repeated(bake('stucco', 1024, 1024, { seed: 6 }), 0.6, 0.6),
      bumpScale: 0.7,
      roughness: 0.95,
    })),
    concrete: () => once('concrete', () => new THREE.MeshStandardMaterial({ map: repeated(bake('concrete', 512, 512, { color: true, a: rgb(0.52, 0.48, 0.42), seed: 7 }), 0.9, 0.9), roughness: 0.92 })),
    /** Texture coordinates in meters: 2.2 m across, 1.15 m up the slope. */
    shingle: (key: string, a: THREE.Color, b: THREE.Color) => once(`shingle-${key}`, () => new THREE.MeshStandardMaterial({ map: repeated(bake('shingle', small ? 512 : 1024, small ? 512 : 1024, { color: true, a, b, seed: 14 + key.length }), 1 / 2.2, 1 / 1.15), roughness: 0.96, side: THREE.DoubleSide })),
    /** Painted boards: a hint of grain, no pattern. */
    siding: (key: string, color: THREE.Color) => once(`siding-${key}`, () => {
      const smooth = texture('smooth', () => bake('smooth', 512, 512, { seed: 2 }))
      const material = new THREE.MeshStandardMaterial({ color, roughness: 0.62, roughnessMap: smooth, bumpMap: smooth, bumpScale: 0.12 })
      // The shade under each board is thinner than the shadow map can hold.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'float lap=fract((vBumpMapUv.y-.12)/.172); diffuseColor.rgb*=(.96+.06*lap)*mix(.5,1.,smoothstep(.02,.09,lap))*mix(1.,.72,smoothstep(.965,1.,lap));')
      }
      material.customProgramCacheKey = () => 'siding'
      return material
    }),    mulch: () => once('mulch', () => new THREE.MeshStandardMaterial({ map: repeated(bake('mulch', 512, 512, { color: true, a: rgb(0.035, 0.019, 0.011), b: rgb(0.16, 0.085, 0.045), seed: 15 }), 0.8, 0.8), roughness: 1 })),
    treeline: () => once('treeline', () => new THREE.MeshBasicMaterial({ map: repeated(bake('treeline', 2048, 256, { color: true, once: true, a: rgb(0.03, 0.065, 0.025), b: rgb(0.17, 0.27, 0.08), seed: 8 }), 3, 1), transparent: true, side: THREE.BackSide, depthWrite: false })),
    plain: (key: string, color: THREE.Color, roughness = 0.8) => once(`plain-${key}`, () => new THREE.MeshStandardMaterial({ color, roughness })),
    leaf: () => once('leaf', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, side: THREE.DoubleSide })),
    /** Blades take their light from straight above, so both sides match the ground they stand on. */
    blade: () => once('blade', () => {
      const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;')
      }
      return material
    }),
    glass: () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: rgb(0.02, 0.028, 0.03), roughness: 0.06, metalness: 0, reflectivity: 0.9, clearcoat: 1, clearcoatRoughness: 0.03 })),
    /** What stands in for a building that would block the view. */
    ghost: () => once('ghost', () => new THREE.MeshBasicMaterial({ color: rgb(0.86, 0.9, 0.87), transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })),
    edge: () => once('edge', () => new THREE.LineBasicMaterial({ color: rgb(0.95, 0.97, 0.94), transparent: true, opacity: 0.75 })),
  }

  return {
    wood,
    vinyl,
    metal,
    tube,
    weave,
    setting,
    hardware: (kind: HardwareId) => (kind === 'black' ? metal('hardware') : once('steel', () => new THREE.MeshStandardMaterial({ color: rgb(0.33, 0.33, 0.325), metalness: 0.8, roughness: 0.46 }))),
    /** A lamp behind frosted plastic. Bright only at dusk. */
    lamp: () => once('lamp', () => new THREE.MeshStandardMaterial({ color: rgb(0.7, 0.66, 0.56), roughness: 0.35, emissive: rgb(1, 0.66, 0.3), emissiveIntensity: 0.12 })),
    /** The main surface of a style in a finish. */
    fence(style: StyleId, finish: FinishId) {
      switch (STYLES[style].family) {
        case 'wood': return wood(finish)
        case 'composite': return pressed(finish)
        case 'vinyl': return vinyl(finish)
        case 'chain-link': return tube(finish)
        case 'aluminum': return metal(finish)
      }
    },
    /** Lamps and windows glow, the far trees go dark. */
    night(on: boolean) {
      this.lamp().emissiveIntensity = on ? 5 : 0.12
      setting.glass().emissive.copy(on ? rgb(0.95, 0.52, 0.2) : rgb(0, 0, 0))
      setting.treeline().color.copy(on ? rgb(0.13, 0.17, 0.26) : rgb(1, 1, 1))
    },
    dispose() {
      surfaces.forEach((material) => material.dispose())
      targets.forEach((target) => target.dispose())
      quad.geometry.dispose()
    },
  }
}

export type Materials = ReturnType<typeof createMaterials>
