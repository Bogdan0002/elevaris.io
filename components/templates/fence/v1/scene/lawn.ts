import * as THREE from 'three'
import type { Ground } from '@/lib/fence/layout'
import { bladeGeometry } from './garden'
import { Parts, seeded, type Shapes } from './kit'
import type { Materials } from './materials'

/** Grass as a surface: laid twice so its repeats don't show, with large lighter and drier patches. */
export function lawnMaterial(materials: Materials) {
  const material = materials.setting.lawn().clone()
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround=(modelMatrix*vec4(position,1.)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec2 vGround;
        float gh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
        float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 g1=texture2D(map,vGround/3.75).rgb;
        vec3 g2=texture2D(map,mat2(.8,-.6,.6,.8)*vGround/5.3+.37).rgb;
        float patchy=gn(vGround*.16+3.)*.5+gn(vGround*.47+9.)*.3+gn(vGround*1.7+5.)*.2;
        vec3 grass=mix(g1,g2,smoothstep(.3,.7,gn(vGround*.7)));
        grass*=.72+.56*patchy;
        grass=mix(vec3(dot(grass,vec3(.3,.6,.1))),grass,.84)*vec3(1.1,1.,.84);
        // Clover in the damp spots, straw where it dries out.
        grass=mix(grass,grass*vec3(.72,.92,.9),smoothstep(.55,.85,gn(vGround*.33+40.))*.55);
        grass=mix(grass,grass*vec3(1.3,1.08,.8),smoothstep(.5,.9,gn(vGround*.13+20.))*.5);
        grass*=1.+.05*smoothstep(-.4,.4,sin(vGround.x*3.6+gn(vGround*.4)));
        diffuseColor.rgb*=grass;`)
  }
  material.customProgramCacheKey = () => 'lawn-ground'
  return material
}

/** Real blades wherever `spot` says, up to `count`. It answers null for places without grass. */
export function mow(target: THREE.Object3D, { shapes, materials, small }: { shapes: Shapes; materials: Materials; small: boolean }, count: number, seed: number, spot: (random: () => number) => { x: number; z: number } | null, ground: Ground = () => 0) {
  const random = seeded(seed)
  const between = (from: number, to: number) => from + random() * (to - from)
  const blades = new Parts()
  const blade = shapes.once('blade', bladeGeometry)
  let placed = 0
  for (let tries = 0; placed < count && tries < count * 4; tries++) {
    const at = spot(random)
    if (!at) continue
    placed++
    const light = between(0.68, 1.42)
    const dry = random() < 0.07 ? 0.5 : random() * 0.14
    blades.add(blade, materials.setting.blade(), {
      ...at,
      y: ground(at.x, at.z) - 0.004,
      yaw: random() * Math.PI * 2,
      pitch: between(-0.1, 0.62),
      scale: [between(1, 1.7) * (small ? 1.65 : 1.08), between(0.5, 1.1), 1],
      tint: new THREE.Color((0.126 + dry * 0.18) * light, (0.198 + dry * 0.07) * light, 0.052 * light),
    })
  }
  blades.build(target, { cast: false })
}
