// A1 冰蓝巨星: the gravity slingshot. Typing loads the burn, segment by segment,
// along the orbit ahead; sending swings the craft round the limb and away.

import { FULL, above, f, f3, glint, linear, probe, radial, rng, sky, sweep } from './kit'
import type { Ctx, Drawn, Look } from './kit'

const [cx, cy, r] = [1452, 78, 372] as const
const ORBIT = r + 60
const REST = 107
/** Where the course points once the swing is done. */
const AHEAD = [1462, 250] as const
const at = (deg: number, q: number): [number, number] => [cx + q * Math.cos((deg * Math.PI) / 180), cy + q * Math.sin((deg * Math.PI) / 180)]
const CENTRE = `transform-origin:${cx}px ${cy}px;`


function globe({ p, pick }: Ctx): { defs: string; draw: string } {
  const defs =
    radial(`air`, [[0.78, p.limb, 0], [0.846, p.limb, pick(0.55, 0.36)], [0.866, p.limb, pick(0.27, 0.2)], [0.91, p.limb, pick(0.1, 0.08)], [1, p.limb, 0]]) +
    radial(`body`, [[0, p.deep], [0.66, p.deep], [0.8, p.mid], [0.92, p.lit], [0.982, p.limb], [1, p.edge]], `gradientUnits="userSpaceOnUse" cx="${f(cx + r * 0.17)}" cy="${f(cy - r * 0.14)}" r="${f(r * 1.222)}"`) +
    linear(`band`, [[0, p.edge, 0], [0.32, p.edge, 1], [0.62, p.edge, 0.4], [1, p.edge, 0]], 'x1="0" y1="0" x2="1" y2="0"') +
    radial(`spot`, [[0, p.deep, 0.8], [0.6, p.deep, 0.55], [1, p.deep, 0]]) +
    `<clipPath id="disc"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`
  let bands = ''
  for (let k = 0; k < 30; k++) {
    const q = -0.9 + k * 0.062
    const half = Math.sqrt(1 - q * q) * r
    const o = 0.018 + 0.05 * Math.pow(0.5 + 0.5 * Math.sin(k * 1.9 + Math.sin(k * 0.7) * 2), 2)
    bands += `<ellipse cx="${cx}" cy="${f(cy + q * r)}" rx="${f(half)}" ry="${f(half * 0.14)}" fill="none" stroke="url(#band)" stroke-width="23" opacity="${f3(o * 1.1)}"/>`
  }
  // High thin cloud: short bright strokes that follow the bands.
  const g = rng(1989)
  let cloud = ''
  for (let k = 0; k < 26; k++) {
    const q = 0.1 + g() * 0.72
    const half = Math.sqrt(1 - q * q) * r
    const from = Math.PI * (0.56 + g() * 0.34)
    const len = 0.08 + g() * 0.24
    const pt = (a: number): string => `${f(cx + half * Math.cos(a))} ${f(cy + q * r + half * 0.14 * Math.sin(a))}`
    cloud += `<path d="M${pt(from)}Q${pt(from + len / 2)} ${pt(from + len)}" stroke-width="${f(0.7 + g() * 1.8)}" opacity="${f3((0.08 + g() * 0.24))}"/>`
  }
  const spot = `<ellipse cx="${f(cx - r * 0.46)}" cy="${f(cy + r * 0.42)}" rx="62" ry="21" fill="url(#spot)"/>`
  const draw =
    `<circle cx="${cx}" cy="${cy}" r="${f(r * 1.19)}" fill="url(#air)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#body)"/>` +
    `<g clip-path="url(#disc)"><g transform="rotate(-23 ${cx} ${cy})">${bands}${spot}<g fill="none" stroke="${pick('#ffffff', p.bg)}" stroke-linecap="round" opacity="${pick(1, 0.7)}">${cloud}</g></g></g>`
  return { defs, draw }
}

/** Neptune's own faint rings, with the three bright arcs of the outer one. */
function rings({ p, pick }: Ctx): string {
  const half = (k: number, o: number, w: number): string => `<path d="M${f(cx - r * k)} ${cy}A${f(r * k)} ${f(r * k * 0.2)} 0 0 0 ${f(cx + r * k)} ${cy}" stroke-width="${w}" opacity="${f3(o * 1.5)}"/>`
  const q = r * 2.54
  const bit = (a: number, b: number): string => {
    const pt = (d: number): string => `${f(cx + q * Math.cos((d * Math.PI) / 180))} ${f(cy + q * 0.2 * Math.sin((d * Math.PI) / 180))}`
    return `<path d="M${pt(b)}A${f(q)} ${f(q * 0.2)} 0 0 1 ${pt(a)}" transform="scale(1)" stroke-width="1.7" opacity=".75"/>`
  }
  return `<g fill="none" stroke="${p.limb}" opacity="${pick(0.68, 1)}" transform="rotate(-23 ${cx} ${cy})">${half(1.72, 0.1, 4)}${half(2.15, 0.2, 0.8)}${half(2.54, 0.22, 0.9)}${bit(121, 118)}${bit(114, 110.5)}${bit(106, 100)}</g>`
}

/**
 * The jump: one quick burst past the window, then a few long faint lines that
 * slow and stand. They keep to the margin, clear of what is being read.
 */
function starbow({ p, pick, s, view }: Ctx): { defs: string; draw: string } {
  const { phase } = view
  const isJump = phase === 'jump'
  const tones = [pick('#a9d2ff', '#2b66a3'), pick('#d6eaff', '#5490c4'), pick('#ffffff', '#7189a6'), pick('#ffd9b0', '#c98a62'), pick('#ff9f74', '#c9502a')] as const
  const toneAt = (from: number): string => tones[Math.min(4, Math.floor(from / 74))] ?? tones[0]
  const spoke = (deg: number, o: number, inner: string): string => `<g transform="translate(${AHEAD[0]} ${AHEAD[1]}) rotate(${f(deg)})" opacity="${f3(o)}">${inner}</g>`
  let burst = ''
  if (isJump) {
    const g = rng(230)
    const past = 'from{transform:translateX(-90px) scaleX(.05);opacity:0}22%{opacity:1}to{transform:translateX(620px) scaleX(3);opacity:0}'
    for (let i = 0; i < 24; i++) {
      const deg = g() * 360
      const from = 60 + g() * 300
      const o = (0.45 + g() * 0.5) * above(AHEAD[1] + Math.sin((deg * Math.PI) / 180) * (from + 120))
      if (o < 0.08) continue
      burst += spoke(deg, o, `<path d="M${f(from)} 0h${f(40 + from * 0.2)}" stroke="${toneAt(from)}" stroke-width="${f(1 + (from / 360) * 1.3)}" ${s.play(past, 'opacity:0', 1.1, { ease: 'cubic-bezier(.55,0,.85,.6)', delay: 0.7 + g() * 0.9, base: `transform-origin:${f(from)}px 0px;` })}/>`)
    }
  }
  // Under way: eighteen lines, thin and pale, none of them over the text.
  const g = rng(77)
  let lines = ''
  for (let i = 0; i < 60 && lines.split('<path').length < 15; i++) {
    const deg = g() * 360
    const from = 74 + g() * 250
    const len = 26 + from * 0.24
    const [x, y] = [AHEAD[0] + Math.cos((deg * Math.PI) / 180) * (from + len), AHEAD[1] + Math.sin((deg * Math.PI) / 180) * (from + len)]
    const o = (0.2 + g() * 0.26) * above(y + 20)
    if (x < 1352 || o < 0.07) continue
    lines += spoke(deg, o, `<path d="M${f(from)} 0h${f(len)}" stroke="${toneAt(from)}" stroke-width="${f(0.8 + g() * 0.5)}" ${s.glide(`transform:translateX(${f(-from * 0.7)}px) scaleX(.2);opacity:0`, 'transform:translateX(0px) scaleX(1);opacity:1', isJump ? 5.5 : 0, 'from{transform:translateX(-60px) scaleX(.3);opacity:0}30%{opacity:1}70%{opacity:1}to{transform:translateX(90px) scaleX(1.3);opacity:0}', 9, { delay: isJump ? 1.7 : 0, phase: g(), base: `transform-origin:${f(from)}px 0px;` })}/>`)
  }
  const defs = radial(`ahead`, [[0, tones[1], pick(0.46, 0.24)], [0.04, tones[0], pick(0.3, 0.22)], [0.16, p.lit, pick(0.18, 0.18)], [0.5, p.lit, pick(0.06, 0.08)], [1, p.lit, 0]])
  return { defs, draw: `<circle cx="${AHEAD[0]}" cy="${AHEAD[1]}" r="330" fill="url(#ahead)" ${s.once('opacity:0', 'opacity:1', isJump ? 1.2 : 0, { delay: 0.9 })}/><g stroke-linecap="round">${burst}${lines}</g>` }
}

function draw(ctx: Ctx): Drawn {
  const { p, pick, dark, s, view } = ctx
  const { phase, level, fromLevel, turns, quiet, fromQuiet } = view
  const body = globe(ctx)
  const isAway = phase === 'jump' || phase === 'work'
  const lean = (n: number): string => `translate(${f(-14 * (n / FULL))}px,${f(-26 * (n / FULL))}px) scale(${f3(1 + 0.2 * (n / FULL))})`
  const burn = phase === 'jump' ? FULL : level

  // ---- the orbit: the craft, and the burn loaded ahead of it
  const lane = (n: number): string => `transform:rotate(${f(-1.4 * n)}deg)`
  let fuel = ''
  for (let i = 0; i < FULL; i++) {
    const a = REST - 4.6 - i * 5
    const d = sweep(cx, cy, ORBIT, a, a - 4.1)
    fuel += `<path d="${d}" stroke="${p.line}" stroke-width="1.2" opacity=".3"/>`
    if (i < level) {
      const isNew = i >= fromLevel && phase === 'cruise'
      fuel += `<g ${s.once('opacity:0', 'opacity:1', isNew ? 0.7 : 0, { delay: isNew ? 0.12 * (i - fromLevel) : 0 })}><path d="${d}" stroke="${p.warm}" stroke-width="11" opacity=".16"/><path d="${d}" stroke="${p.warm}" stroke-width="3.2"/></g>`
    }
  }
  const [px, py] = at(REST, ORBIT)
  const heat = (n: number): string => `transform:scale(${f3(0.18 + 0.82 * (n / FULL))},${f3(0.45 + 0.55 * (n / FULL))});opacity:${f3(n === 0 ? 0 : 0.45 + 0.5 * (n / FULL))}`
  const flame = `<g transform="translate(${f(px)} ${f(py)}) rotate(${REST - 90})"><circle r="34" fill="url(#hot)" ${s.once(`opacity:${f3(fromLevel / FULL)}`, `opacity:${f3(burn / FULL)}`, 0.9)}/><g ${s.once(heat(fromLevel), heat(burn), phase === 'jump' ? 0.35 : 0.9, { base: 'transform-origin:-6px 0px;' })}><path d="M-6 -4Q-30 -3.5 -74 0Q-30 3.5 -6 4Z" fill="url(#jet)"/><path d="M-6 -2Q-22 -1.5 -42 0Q-22 1.5 -6 2Z" fill="${pick('#fff3e2', p.warm)}"/></g></g>`
  let wake = ''
  for (let k = 0; k < 12; k++) wake += `<path d="${sweep(cx, cy, ORBIT, REST + 2 + k * 5, REST + 7.2 + k * 5)}" stroke-width="${f(4.6 - k * 0.33)}" opacity="${f3(0.8 * Math.pow(1 - k / 12, 1.4))}"/>`
  const craft = `${flame}${probe(p, px, py, REST - 90, 1.12)}`
  const swing =
    phase === 'jump'
      ? s.once(`${lane(level)};opacity:1`, 'transform:rotate(-104deg);opacity:0', 1.55, { ease: 'cubic-bezier(.5,0,.86,.52)', base: CENTRE })
      : phase === 'work' || phase === 'dock'
        ? `style="opacity:0"`
        : phase === 'arrive'
          ? s.once('transform:rotate(52deg);opacity:0', 'transform:rotate(0deg);opacity:1', 2.7, { ease: 'cubic-bezier(.12,.75,.2,1)', delay: 0.5, base: CENTRE })
          : s.once(lane(fromLevel), lane(level), 1.3, { base: CENTRE })
  const orbit =
    `<g ${swing}><path d="${sweep(cx, cy, ORBIT, 168, 60)}" stroke="${p.line}" stroke-width=".8" fill="none" opacity=".28" stroke-dasharray="1 6" stroke-linecap="round"/>` +
    (phase === 'jump' ? `<g fill="none" stroke="${p.warm}" stroke-linecap="round" ${s.once('opacity:0', 'opacity:1', 0.8, { delay: 0.25 })}>${wake}</g>` : '') +
    `<g fill="none" stroke-linecap="butt">${fuel}</g>${craft}</g>`

  // ---- what earlier turns left: the lines of old flybys
  let traces = ''
  for (let k = 0; k < Math.min(turns, 7); k++) {
    const isNew = phase === 'arrive' && k === Math.min(turns, 7) - 1
    traces += `<path d="${sweep(cx, cy, ORBIT + 16 + k * 10, 171 - k * 3, 46 + k * 2)}" fill="none" stroke="${p.limb}" stroke-width=".9" ${s.once('opacity:0', `opacity:${f3(0.42 - k * 0.036)}`, isNew ? 2 : 0, { delay: 1.8 })}/>`
  }

  // ---- Triton: a speck in flight, a harbour at rest
  const [tx, ty] = [1140, 430]
  const moored = 'transform:translate(256px,52px) scale(4)'
  const moon =
    `<g ${s.once(phase === 'dock' ? 'transform:translate(0px,0px) scale(1)' : 'opacity:0', phase === 'dock' ? moored : 'opacity:1', phase === 'dock' ? 2.2 : phase === 'arrive' ? 2 : 0, { base: `transform-origin:${tx}px ${ty}px;` })}>` +
    `<circle cx="${tx}" cy="${ty}" r="12" fill="${pick('#0c1428', '#d3dfe9')}"/><path d="M${tx} ${ty - 12}A12 12 0 0 0 ${tx} ${ty + 12}A15.5 15.5 0 0 1 ${tx} ${ty - 12}Z" transform="rotate(-42 ${tx} ${ty})" fill="${p.edge}" opacity=".9"/>` +
    `<g fill="${pick('#1b2a4c', '#b7c9d8')}"><circle cx="${tx + 3}" cy="${ty + 2}" r="1.8"/><circle cx="${tx - 2}" cy="${ty - 4}" r="1.1"/><circle cx="${tx + 6}" cy="${ty - 4}" r=".9"/></g>` +
    (phase === 'dock' ? `<g ${s.once('opacity:0', 'opacity:1', 1.2, { delay: 1.5 })}><circle cx="${tx + 4}" cy="${ty - 14}" r="13" fill="url(#hot)" opacity=".75"/>${probe(p, tx + 4, ty - 14.6, -64, 0.26)}</g>` : '') +
    '</g>'

  // ---- the camera
  const dim = (q: number): string => f3(1 - 0.5 * q)
  const view0 = `transform:${lean(fromLevel)};opacity:${dim(fromQuiet)}`
  const world =
    phase === 'jump'
      ? s.once(`transform:${lean(level)};opacity:1`, 'transform:translate(560px,-300px) scale(2.5) rotate(14deg);opacity:0', 2, { ease: 'cubic-bezier(.62,0,.9,.42)', base: 'transform-origin:1380px 470px;' })
      : phase === 'arrive'
        ? s.once(`transform:translate(${AHEAD[0] - cx}px,${AHEAD[1] - cy}px) scale(.06);opacity:0`, `transform:translate(0px,0px) scale(1);opacity:${dim(quiet)}`, 2.7, { ease: 'cubic-bezier(.14,.72,.16,1)', base: CENTRE })
        : phase === 'dock'
          ? s.once(view0, 'transform:translate(0px,0px) scale(.94);opacity:.5', 2.2, { base: 'transform-origin:1452px 0px;' })
          : s.once(view0, `transform:${lean(level)};opacity:${dim(quiet)}`, 1.4, { base: 'transform-origin:1380px 470px;' })
  const bow = isAway || phase === 'arrive' ? starbow(ctx) : { defs: '', draw: '' }
  const bowShown = phase === 'arrive' ? `<g ${s.once('opacity:1', 'opacity:0', 1.1)}>${bow.draw}</g>` : bow.draw

  return {
    defs: body.defs + bow.defs + radial(`hot`, [[0, p.warm, 0.75], [0.4, p.warm, 0.26], [1, p.warm, 0]]) + linear(`jet`, [[0, p.warm, 0], [0.7, p.warm, 0.7], [1, p.warm, 1]], 'x1="0" y1="0" x2="1" y2="0"'),
    back: `<g ${phase === 'jump' ? s.once('opacity:1', 'opacity:.35', 1.6) : `style="opacity:${phase === 'work' ? 0.35 : 1}"`}>${sky(p, 7, 110)}${dark(sky(p, 8, 190) + glint(292, 118, 9, p.edge, 0.7) + glint(1018, 96, 6, p.edge, 0.5))}</g>`,
    scene: (phase === 'work' ? '' : `<g ${world}>${rings(ctx)}${body.draw}<g opacity="${pick(0.72, 1)}">${traces}</g></g>`) + bowShown,
    // The craft is drawn over the fade at the foot: it is what the eye follows.
    front: phase === 'work' ? '' : `<g ${phase === 'cruise' ? s.once(`transform:${lean(fromLevel)}`, `transform:${lean(level)}`, 1.4, { base: 'transform-origin:1380px 470px;' }) : ''}>${orbit}</g>${phase === 'jump' ? '' : moon}`,
  }
}

export const NEPTUNE: Look = {
  name: '蓝星',
  play: '点亮一圈燃料，绕着行星甩出去',
  also: ['冰蓝巨星', '海王星', 'a1', 'blue', 'planet'],
  picture: { crop: [1000, 176, 690, 388], load: 4 },
  parts: { verse: 'caption', course: 'axis', fleet: 'stars' },
  alt: '一颗巨大的冰蓝行星停在右上角，飞船在它的轨道上',
  night: { bg: '#060a14', ink: '#e6edf8', muted: '#94a4c0', line: '#7f9cd0', warm: '#ff9a5c', edge: '#e6f3ff', lit: '#4a88e6', mid: '#143477', deep: '#070d1c', limb: '#8fc4ff', ring1: '#7f9cd0', ring2: '#7f9cd0', ring3: '#7f9cd0', star0: '#cfe0ff', star1: '#ffffff', star2: '#a9c4f5', star3: '#ffe9cf' },
  day: { bg: '#edf2f6', ink: '#1c2939', muted: '#52627a', line: '#7189a6', warm: '#c9502a', edge: '#2b66a3', lit: '#78aad4', mid: '#b4cfe4', deep: '#dfe9f0', limb: '#5490c4', ring1: '#7189a6', ring2: '#7189a6', ring3: '#7189a6', star0: '#6d7f97', star1: '#8b98a8', star2: '#5a6c86', star3: '#6d7f97' },
  draw,
}
