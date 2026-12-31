import * as THREE from 'three'
import type { FinishId } from '@/lib/fence/catalog'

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

// Eight different planks, one per row. A board picks a row and a starting point from its own position.
const PLANK = /* glsl */ `
  float row=floor(vUv.y*8.), v=fract(vUv.y*8.);
  float x=vUv.x*2.4, y=(v-.5)*.14;
  float r1=hash(vec2(row,3.)), r2=hash(vec2(row,7.)), r3=hash(vec2(row,11.));
  vec2 per=vec2(1024.);
  float bend=(fbm(vec2(vUv.x*4.,row*5.+v*.8),vec2(4.,1024.))-.5)*.05;
  float taper=.03*sin(6.2831*(vUv.x+r3));
  vec2 k=vec2((x-2.4*r2)*.35, y-(r1-.5)*.07);
  float knot=r3>.6 ? exp(-dot(k,k)*7000.) : 0.;
  float d=sqrt(pow(y-(r1-.5)*.09+bend*.5,2.)+pow(.018+.03*r2+taper+bend*.35,2.))+knot*.022;
  float ring=fract(d*(130.+70.*r1)+fbm(vec2(vUv.x*8.,v*3.+row*9.),vec2(8.,1024.))*.5);
  float late=smoothstep(.35,.92,ring)*(1.-smoothstep(.93,1.,ring));
  float fiber=noise(vec2(vUv.x*48.,vUv.y*1500.),vec2(48.,1500.));
  float fiber2=noise(vec2(vUv.x*160.,vUv.y*2600.),vec2(160.,2600.));
  float pore=smoothstep(.8,1.,noise(vec2(vUv.x*220.,vUv.y*1900.+7.),vec2(220.,1900.)));
  float wash=fbm(vec2(vUv.x*3.,vUv.y*24.),vec2(3.,24.));
`

const SHADERS = {
  wood: PLANK + /* glsl */ `
    vec3 c=mix(uA,uB,late*.42+fiber*.24+wash*.34-.08);
    c*=.9+.2*fiber2-.22*pore;
    c=mix(c,uB*.55,clamp(knot*1.1,0.,.6));
    gl_FragColor=vec4(c,1.);`,
  woodDetail: PLANK + /* glsl */ `
    float h=.6-late*.26-fiber*.24-pore*.3+fiber2*.1;
    gl_FragColor=vec4(h,.62+.2*fiber-.14*late,0.,1.);`,
  // Height in red, roughness in green.
  smooth: /* glsl */ `
    float h=fbm(vUv*24.,vec2(24.)); float streak=noise(vec2(vUv.x*90.,vUv.y*4.),vec2(90.,4.));
    gl_FragColor=vec4(h*.6+streak*.4,.84+.3*h,0.,1.);`,
  powder: /* glsl */ `
    float h=fbm(vUv*150.,vec2(150.)); gl_FragColor=vec4(h,.8+.35*h,0.,1.);`,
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

// Linear-light colors. White vinyl stays well under 1 so it keeps its shape in full sun.
const WOOD: Partial<Record<FinishId, [THREE.Color, THREE.Color]>> = {
  cedar: [new THREE.Color(0.54, 0.318, 0.168), new THREE.Color(0.265, 0.115, 0.048)],
  walnut: [new THREE.Color(0.2, 0.11, 0.063), new THREE.Color(0.07, 0.033, 0.018)],
}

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

  let woodDetail: THREE.Texture | null = null
  let smooth: THREE.Texture | null = null
  let powder: THREE.Texture | null = null

  /** Boards read their own strip of the plank sheet, along the grain. */
  function wood(finish: FinishId) {
    return once(`wood-${finish}`, () => {
      const [a, b] = WOOD[finish]!
      woodDetail ??= bake('woodDetail', 2048, 1024, { seed: 4 })
      const material = new THREE.MeshStandardMaterial({
        map: bake('wood', 2048, 1024, { color: true, a, b, seed: 4 }),
        bumpMap: woodDetail,
        bumpScale: 1.1,
        roughnessMap: woodDetail,
        roughness: finish === 'walnut' ? 0.82 : 1,
      })
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', /* glsl */ `
          #include <uv_vertex>
          #ifdef USE_INSTANCING
            float plank=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453);
            vec2 plankUv=vec2(uv.x/2.4+fract(plank*91.7),(floor(plank*8.)+.05+.9*clamp(uv.y,0.,1.))/8.);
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

  function vinyl(finish: FinishId) {
    return once(`vinyl-${finish}`, () => {
      smooth ??= bake('smooth', 512, 512, { seed: 2 })
      return new THREE.MeshStandardMaterial({
        color: finish === 'white' ? new THREE.Color(0.77, 0.78, 0.775) : new THREE.Color(0.55, 0.445, 0.305),
        roughness: 0.46,
        roughnessMap: smooth,
        bumpMap: smooth,
        bumpScale: 0.25,
      })
    })
  }

  function metal(finish: FinishId | 'hardware') {
    return once(`metal-${finish}`, () => {
      powder ??= bake('powder', 512, 512, { seed: 3 })
      return new THREE.MeshStandardMaterial({
        color: finish === 'bronze' ? new THREE.Color(0.078, 0.047, 0.028) : new THREE.Color(0.017, 0.018, 0.019),
        metalness: 0.25,
        roughness: finish === 'hardware' ? 0.42 : 0.48,
        roughnessMap: powder,
        bumpMap: powder,
        bumpScale: 0.2,
      })
    })
  }

  function repeated(texture: THREE.Texture, x: number, y: number) {
    texture.repeat.set(x, y)
    return texture
  }

  const setting = {
    lawn: () => once('lawn', () => new THREE.MeshStandardMaterial({ map: repeated(bake('lawn', 1024, 1024, { color: true, a: new THREE.Color(0.075, 0.125, 0.026), b: new THREE.Color(0.17, 0.255, 0.058), seed: 5 }), 24, 24), roughness: 1 })),
    stucco: () => once('stucco', () => new THREE.MeshStandardMaterial({
      map: repeated(bake('stuccoColor', 512, 512, { color: true, a: new THREE.Color(0.76, 0.665, 0.53), seed: 6 }), 0.5, 0.5),
      bumpMap: repeated(bake('stucco', 1024, 1024, { seed: 6 }), 0.6, 0.6),
      bumpScale: 0.7,
      roughness: 0.95,
    })),
    concrete: () => once('concrete', () => new THREE.MeshStandardMaterial({ map: repeated(bake('concrete', 512, 512, { color: true, a: new THREE.Color(0.52, 0.48, 0.42), seed: 7 }), 0.9, 0.9), roughness: 0.92 })),
    treeline: () => once('treeline', () => new THREE.MeshBasicMaterial({ map: repeated(bake('treeline', 2048, 256, { color: true, once: true, a: new THREE.Color(0.03, 0.065, 0.025), b: new THREE.Color(0.17, 0.27, 0.08), seed: 8 }), 3, 1), transparent: true, side: THREE.BackSide, depthWrite: false })),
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
    glass: () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.02, 0.028, 0.03), roughness: 0.06, metalness: 0, reflectivity: 0.9, clearcoat: 1, clearcoatRoughness: 0.03 })),
  }

  return {
    wood,
    vinyl,
    metal,
    setting,
    fence: (finish: FinishId) => (finish === 'cedar' || finish === 'walnut' ? wood(finish) : finish === 'white' || finish === 'sand' ? vinyl(finish) : metal(finish)),
    dispose() {
      surfaces.forEach((material) => material.dispose())
      targets.forEach((target) => target.dispose())
      quad.geometry.dispose()
    },
  }
}

export type Materials = ReturnType<typeof createMaterials>
